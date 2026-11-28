import type { ListResult, Thought } from "@blurt/core";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

export class UnauthorizedError extends ApiError {
  constructor() {
    super("unauthorized", 401);
    this.name = "UnauthorizedError";
  }
}

export type ThoughtPage = ListResult & { seq?: number };

/** Thin HTTP layer for thought endpoints. No local snapshot or sync stream. */
export class ThoughtsApi {
  constructor(
    private readonly baseUrl: string,
    private readonly getAccessToken: () => string | null,
  ) {}

  private headers(): Record<string, string> {
    const token = this.getAccessToken();
    return token ? { authorization: `Bearer ${token}` } : {};
  }

  private async error(res: Response, fallback: string): Promise<Error> {
    if (res.status === 401) return new UnauthorizedError();
    const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    return new ApiError(data?.error?.message ?? fallback, res.status);
  }

  async list(cursor: string | undefined, limit: number): Promise<ThoughtPage> {
    const url = new URL(`${this.baseUrl}/api/v1/thoughts`);
    url.searchParams.set("limit", String(limit));
    if (cursor) url.searchParams.set("cursor", cursor);
    const res = await fetch(url.toString(), { headers: this.headers() });
    if (!res.ok) throw await this.error(res, "Couldn't load thoughts");
    return (await res.json()) as ThoughtPage;
  }

  async create(thought: Thought): Promise<Thought> {
    const res = await fetch(`${this.baseUrl}/api/v1/thoughts`, {
      method: "POST",
      headers: { "content-type": "application/json", ...this.headers() },
      body: JSON.stringify({ id: thought.id, text: thought.text, createdAt: thought.createdAt }),
    });
    if (!res.ok) throw await this.error(res, "Couldn't save thought");
    return (await res.json()) as Thought;
  }

  async remove(id: string): Promise<void> {
    const res = await fetch(`${this.baseUrl}/api/v1/thoughts/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: this.headers(),
    });
    if (res.ok || res.status === 404) return;
    throw await this.error(res, "Couldn't delete thought");
  }
}

export function isRetriableError(err: unknown): boolean {
  return !(err instanceof ApiError) || err.status >= 500;
}
