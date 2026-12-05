import { pool } from './pool.js';
import { generateEmbeddings, toPgVector } from '../services/embeddingService.js';

const BATCH_SIZE = 20;

async function backfillTable(client, table, buildText) {
  let processed = 0;

  while (true) {
    const { rows } = await client.query(
      `SELECT * FROM ${table} WHERE embedding IS NULL ORDER BY created_at ASC LIMIT $1`,
      [BATCH_SIZE]
    );

    if (rows.length === 0) break;

    const texts = rows.map(buildText);
    const embeddings = await generateEmbeddings(texts);

    if (!embeddings) {
      console.warn(
        `AI service unavailable or GEMINI_API_KEY not configured; stopping backfill for ${table} (${processed} embedded so far).`
      );
      return { processed, aborted: true };
    }

    for (let i = 0; i < rows.length; i++) {
      await client.query(
        `UPDATE ${table} SET embedding = $1::vector, updated_at = NOW() WHERE id = $2`,
        [toPgVector(embeddings[i]), rows[i].id]
      );
      processed++;
    }
  }

  return { processed, aborted: false };
}

async function runBackfill() {
  const client = await pool.connect();
  try {
    const notesRes = await backfillTable(
      client,
      'notes',
      (n) => `${n.title}\n\n${n.content || ''}`.trim()
    );
    console.log(`Notes embedded: ${notesRes.processed}`);

    if (!notesRes.aborted) {
      const memRes = await backfillTable(
        client,
        'memories',
        (m) => m.content
      );
      console.log(`Memories embedded: ${memRes.processed}`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

runBackfill().catch((err) => {
  console.error('Embedding backfill failed:', err);
  process.exit(1);
});

