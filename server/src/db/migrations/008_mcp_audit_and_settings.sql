CREATE TABLE IF NOT EXISTS mcp_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  token_id UUID REFERENCES api_tokens(id) ON DELETE SET NULL,
  tool_name TEXT NOT NULL,
  scope_used TEXT NOT NULL DEFAULT 'read',
  status TEXT NOT NULL CHECK (status IN ('ok', 'denied', 'error')),
  duration_ms INTEGER NOT NULL DEFAULT 0,
  input_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mcp_audit_token_created
  ON mcp_audit_log (token_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mcp_audit_user_created
  ON mcp_audit_log (user_id, created_at DESC);

ALTER TABLE user_settings
  ADD COLUMN IF NOT EXISTS mcp_enabled BOOLEAN NOT NULL DEFAULT TRUE;
