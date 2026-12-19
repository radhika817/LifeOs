import { query } from '../db/pool.js';

const SENSITIVE_KEY_RE = /^(content|notes|secret|token|password|api_key|authorization|secret_value)$/i;
const TOKEN_VALUE_RE = /lifeos_[A-Za-z0-9_-]+/g;

function redactValue(key, val) {
  if (val === null || val === undefined) return val;
  if (SENSITIVE_KEY_RE.test(key)) {
    const len = typeof val === 'string' ? val.length : JSON.stringify(val).length;
    return `[redacted:${len}chars]`;
  }
  if (typeof val === 'string') {
    return val.replace(TOKEN_VALUE_RE, 'lifeos_[REDACTED]');
  }
  if (Array.isArray(val)) {
    return val.slice(0, 10).map((item) => redactValue(key, item));
  }
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = redactValue(k, v);
    }
    return out;
  }
  return val;
}

/**
 * Build a redacted, <=500 char summary of query + body inputs for mcp_audit_log.
 * Never stores raw note content, task notes, full tokens, or secrets.
 */
export function sanitizeInputSummary(queryObj = {}, bodyObj = {}) {
  const combined = {};
  if (queryObj && typeof queryObj === 'object' && Object.keys(queryObj).length > 0) {
    combined.query = redactValue('query', queryObj);
  }
  if (bodyObj && typeof bodyObj === 'object' && Object.keys(bodyObj).length > 0) {
    combined.body = redactValue('body', bodyObj);
  }
  if (Object.keys(combined).length === 0) {
    return null;
  }
  const str = JSON.stringify(combined).replace(TOKEN_VALUE_RE, 'lifeos_[REDACTED]');
  return str.length > 500 ? `${str.slice(0, 497)}...` : str;
}

export async function logMcpAudit({
  userId = null,
  tokenId = null,
  toolName,
  scopeUsed = 'read',
  status,
  durationMs = 0,
  inputSummary = null,
}) {
  await query(
    `INSERT INTO mcp_audit_log (user_id, token_id, tool_name, scope_used, status, duration_ms, input_summary)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      userId,
      tokenId,
      String(toolName).slice(0, 100),
      scopeUsed,
      status,
      Math.max(0, Math.round(durationMs)),
      inputSummary ? String(inputSummary).slice(0, 500) : null,
    ]
  );
}
