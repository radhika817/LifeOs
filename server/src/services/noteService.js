import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import { validateSafeUrl } from '../utils/urlSafety.js';
import { generateEmbedding, toPgVector } from './embeddingService.js';

const MAX_FETCH_BYTES = 1024 * 1024; // 1 MB cap
const FETCH_TIMEOUT_MS = 5000;

function embedNoteInBackground(userId, noteId, title, content) {
  const text = `${title}\n\n${content || ''}`.trim();
  if (!text) return;

  generateEmbedding(text)
    .then(async (vec) => {
      if (!vec) return;
      await query(
        'UPDATE notes SET embedding = $1::vector, updated_at = NOW() WHERE id = $2 AND user_id = $3',
        [toPgVector(vec), noteId, userId]
      );
    })
    .catch((err) => {
      console.error('Background note embedding error:', err.message);
    });
}

function extractHtmlTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return null;
  return match[1].replace(/\s+/g, ' ').trim().slice(0, 250) || null;
}

export async function listNotes(userId, filters = {}) {
  const conditions = ['user_id = $1'];
  const params = [userId];
  let idx = 2;

  if (filters.tag) {
    conditions.push(`$${idx++} = ANY(tags)`);
    params.push(filters.tag);
  }
  if (filters.pinned === 'true') {
    conditions.push('pinned = TRUE');
  } else if (filters.pinned === 'false') {
    conditions.push('pinned = FALSE');
  }
  if (filters.q) {
    conditions.push(`(title ILIKE $${idx} OR content ILIKE $${idx})`);
    params.push(`%${filters.q}%`);
    idx++;
  }

  const { rows } = await query(
    `SELECT id, user_id, title, content, source_url, tags, pinned,
            (embedding IS NOT NULL) AS has_embedding,
            created_at, updated_at
     FROM notes
     WHERE ${conditions.join(' AND ')}
     ORDER BY pinned DESC, updated_at DESC`,
    params
  );

  return rows;
}

export async function createNote(userId, data) {
  const {
    rows: [note],
  } = await query(
    `INSERT INTO notes (user_id, title, content, source_url, tags, pinned)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, user_id, title, content, source_url, tags, pinned,
               (embedding IS NOT NULL) AS has_embedding,
               created_at, updated_at`,
    [
      userId,
      data.title,
      data.content ?? '',
      data.source_url ?? null,
      data.tags ?? [],
      data.pinned ?? false,
    ]
  );

  embedNoteInBackground(userId, note.id, note.title, note.content);
  return note;
}

export async function updateNote(userId, noteId, data) {
  const fields = [];
  const params = [];
  let idx = 1;

  for (const key of ['title', 'content', 'source_url', 'tags', 'pinned']) {
    if (key in data) {
      fields.push(`${key} = $${idx++}`);
      params.push(data[key]);
    }
  }

  fields.push('updated_at = NOW()');
  params.push(noteId, userId);

  const { rows } = await query(
    `UPDATE notes
     SET ${fields.join(', ')}
     WHERE id = $${idx++} AND user_id = $${idx}
     RETURNING id, user_id, title, content, source_url, tags, pinned,
               (embedding IS NOT NULL) AS has_embedding,
               created_at, updated_at`,
    params
  );

  if (rows.length === 0) {
    throw new AppError('Note not found', 404);
  }

  const updated = rows[0];
  if ('title' in data || 'content' in data) {
    embedNoteInBackground(userId, updated.id, updated.title, updated.content);
  }
  return updated;
}

export async function deleteNote(userId, noteId) {
  const { rowCount } = await query(
    'DELETE FROM notes WHERE id = $1 AND user_id = $2',
    [noteId, userId]
  );
  if (rowCount === 0) {
    throw new AppError('Note not found', 404);
  }
}

export async function createNoteFromUrl(userId, rawUrl, tags = ['link']) {
  const parsed = await validateSafeUrl(rawUrl);

  let title = parsed.hostname;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(parsed.toString(), {
      method: 'GET',
      headers: { 'User-Agent': 'LifeOS-SecondBrain/1.0' },
      redirect: 'follow',
      signal: controller.signal,
    });

    if (res.ok && res.body) {
      const reader = res.body.getReader();
      let received = 0;
      const chunks = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > MAX_FETCH_BYTES) {
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
      const html = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
      const extracted = extractHtmlTitle(html);
      if (extracted) title = extracted;
    }
  } catch {
    // Fall back to hostname if page fetch times out or fails
  } finally {
    clearTimeout(timer);
  }

  return createNote(userId, {
    title,
    content: `Saved link: ${parsed.toString()}`,
    source_url: parsed.toString(),
    tags: tags.length > 0 ? tags : ['link'],
    pinned: false,
  });
}

/**
 * Search user notes using semantic pgvector cosine similarity,
 * falling back to PostgreSQL full-text search (tsvector + ILIKE) when embeddings are unavailable.
 *
 * @param {string} userId
 * @param {string} searchQuery
 * @param {{ embedFn?: (q: string) => Promise<number[] | null>, queryFn?: typeof query }} [deps]
 */
export async function searchNotes(userId, searchQuery, deps = {}) {
  const q = (searchQuery || '').trim();
  if (!q) {
    return { mode: 'keyword', results: [] };
  }

  const embedFn = deps.embedFn ?? generateEmbedding;
  const queryFn = deps.queryFn ?? query;

  const vec = await embedFn(q);
  if (vec) {
    const { rows } = await queryFn(
      `SELECT id, user_id, title, content, source_url, tags, pinned,
              created_at, updated_at,
              GREATEST(0, ROUND((1 - (embedding <=> $2::vector))::numeric, 4))::float AS similarity
       FROM notes
       WHERE user_id = $1 AND embedding IS NOT NULL
       ORDER BY embedding <=> $2::vector ASC
       LIMIT 8`,
      [userId, toPgVector(vec)]
    );

    if (rows.length > 0) {
      return { mode: 'semantic', results: rows };
    }
  }

  // Fallback: PostgreSQL full-text search
  const { rows: ftsRows } = await queryFn(
    `SELECT id, user_id, title, content, source_url, tags, pinned,
            created_at, updated_at,
            LEAST(1.0, ROUND(ts_rank(search_tsv, websearch_to_tsquery('english', $2))::numeric, 4))::float AS similarity
     FROM notes
     WHERE user_id = $1
       AND search_tsv @@ websearch_to_tsquery('english', $2)
     ORDER BY similarity DESC, updated_at DESC
     LIMIT 8`,
    [userId, q]
  );

  if (ftsRows.length > 0) {
    return { mode: 'keyword', results: ftsRows };
  }

  // Secondary keyword fallback: ILIKE substring match
  const { rows: likeRows } = await queryFn(
    `SELECT id, user_id, title, content, source_url, tags, pinned,
            created_at, updated_at,
            0.5::float AS similarity
     FROM notes
     WHERE user_id = $1
       AND (title ILIKE $2 OR content ILIKE $2 OR $3 = ANY(tags))
     ORDER BY pinned DESC, updated_at DESC
     LIMIT 8`,
    [userId, `%${q}%`, q.toLowerCase()]
  );

  return { mode: 'keyword', results: likeRows };
}

