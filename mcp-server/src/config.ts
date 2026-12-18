export interface McpConfig {
  apiUrl: string;
  apiToken: string;
  transport: 'stdio' | 'http';
  host: string;
  port: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): McpConfig {
  const apiUrl = (env.LIFEOS_API_URL || 'http://localhost:5000').replace(/\/$/, '');
  const apiToken = (env.LIFEOS_API_TOKEN || '').trim();
  const transport = env.MCP_TRANSPORT === 'http' ? 'http' : 'stdio';
  const host = (env.MCP_HOST || '127.0.0.1').trim();
  const port = Number(env.MCP_PORT || 3100);

  return {
    apiUrl,
    apiToken,
    transport,
    host,
    port: Number.isFinite(port) && port > 0 ? port : 3100,
  };
}

