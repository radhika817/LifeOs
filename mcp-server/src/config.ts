export interface McpConfig {
  apiUrl: string;
  apiToken: string;
  transport: 'stdio' | 'http';
  host: string;
  port: number;
  readOnly: boolean;
  allowRemoteBind: boolean;
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

export function validateBindHost(host: string, allowRemoteBind: boolean): void {
  const normalized = host.trim().toLowerCase();
  if (LOOPBACK_HOSTS.has(normalized)) {
    return;
  }
  if (!allowRemoteBind) {
    throw new Error(
      `Refusing to bind MCP HTTP server to non-localhost address "${host}". Set MCP_ALLOW_REMOTE_BIND=true to allow remote binding.`
    );
  }
  console.error(
    `[lifeos-mcp] WARNING: MCP_ALLOW_REMOTE_BIND=true — binding HTTP server to non-localhost host "${host}". Ensure TLS and network controls are in place!`
  );
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): McpConfig {
  const apiUrl = (env.LIFEOS_API_URL || 'http://localhost:5000').replace(/\/$/, '');
  const apiToken = (env.LIFEOS_API_TOKEN || '').trim();
  const transport = env.MCP_TRANSPORT === 'http' ? 'http' : 'stdio';
  const host = (env.MCP_HOST || '127.0.0.1').trim();
  const rawPort = env.MCP_PORT !== undefined ? Number(env.MCP_PORT) : 3100;
  const readOnly = env.MCP_READ_ONLY === 'true' || env.MCP_READ_ONLY === '1';
  const allowRemoteBind =
    env.MCP_ALLOW_REMOTE_BIND === 'true' || env.MCP_ALLOW_REMOTE_BIND === '1';

  return {
    apiUrl,
    apiToken,
    transport,
    host,
    port: Number.isFinite(rawPort) && rawPort >= 0 ? rawPort : 3100,
    readOnly,
    allowRemoteBind,
  };
}
