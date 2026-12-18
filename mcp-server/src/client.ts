export class LifeOsApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'LifeOsApiError';
    this.status = status;
  }
}

export class LifeOsClient {
  private readonly baseUrl: string;
  private readonly defaultToken: string;

  constructor(baseUrl: string, apiToken: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.defaultToken = apiToken;
  }

  async request<T>(
    method: 'GET' | 'POST',
    path: string,
    options: { query?: Record<string, string | number | undefined>; body?: unknown; token?: string } = {}
  ): Promise<T> {
    const token = (options.token ?? this.defaultToken).trim();
    if (!token) {
      throw new LifeOsApiError('Missing LIFEOS_API_TOKEN. Create an API token in LifeOS Settings.', 401);
    }

    const url = new URL(`${this.baseUrl}${path}`);
    if (options.query) {
      for (const [k, v] of Object.entries(options.query)) {
        if (v !== undefined && v !== '') {
          url.searchParams.set(k, String(v));
        }
      }
    }

    let res: Response;
    try {
      res = await fetch(url.toString(), {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new LifeOsApiError('Cannot reach LifeOS API server. Check LIFEOS_API_URL.', 503);
    }

    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (errBody?.error) {
          msg = errBody.error;
        }
      } catch {
        // ignore parse errors
      }
      if (res.status === 429) {
        msg = 'Rate limit reached, retry later.';
      }
      throw new LifeOsApiError(msg, res.status);
    }

    return (await res.json()) as T;
  }
}

