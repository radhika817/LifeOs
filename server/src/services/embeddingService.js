const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const AI_SERVICE_SECRET = process.env.AI_SERVICE_SECRET || '';
const REQUEST_TIMEOUT_MS = 5000;
const MAX_RETRIES = 1;

/**
 * Format a numeric embedding array as a pgvector literal string "[0.1,0.2,...]".
 * @param {number[]} vec
 */
export function toPgVector(vec) {
  return `[${vec.map((n) => Number(n)).join(',')}]`;
}

/**
 * Call the Python AI service /embed endpoint with timeout & retry.
 * Returns null if the AI service or API key is unavailable (graceful degradation).
 *
 * @param {string[]} texts
 * @returns {Promise<number[][] | null>}
 */
export async function generateEmbeddings(texts) {
  if (!Array.isArray(texts) || texts.length === 0) return [];
  if (!AI_SERVICE_SECRET) return null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(`${AI_SERVICE_URL}/embed`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Service-Secret': AI_SERVICE_SECRET,
        },
        body: JSON.stringify({ texts }),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!res.ok) {
        if (res.status >= 500 && attempt < MAX_RETRIES) continue;
        return null;
      }

      const data = await res.json();
      if (!Array.isArray(data?.embeddings) || data.embeddings.length !== texts.length) {
        return null;
      }
      return data.embeddings;
    } catch {
      clearTimeout(timer);
      if (attempt >= MAX_RETRIES) return null;
    }
  }

  return null;
}

/**
 * Embed a single string, returning null when unavailable.
 * @param {string} text
 * @returns {Promise<number[] | null>}
 */
export async function generateEmbedding(text) {
  const result = await generateEmbeddings([text]);
  return result ? result[0] : null;
}

