// Strict fixed-window rate limiting on the Workers free plan.
// One Durable Object instance per client key is globally unique and single-threaded,
// so concurrent requests from many edge locations are counted in one place.
// (The `ratelimits` binding and per-isolate maps are per-location and approximate.)
export class RateLimiter {
  private windows = new Map<string, { count: number; reset: number }>();

  async fetch(request: Request): Promise<Response> {
    const { name, max, windowMs } = (await request.json()) as { name: string; max: number; windowMs: number };
    const now = Date.now();
    const current = this.windows.get(name);
    if (!current || current.reset <= now) {
      this.windows.set(name, { count: 1, reset: now + windowMs });
      return Response.json({ ok: true, remaining: max - 1 });
    }
    current.count += 1;
    return Response.json({ ok: current.count <= max, remaining: Math.max(0, max - current.count), retryAfter: Math.ceil((current.reset - now) / 1000) });
  }
}

export type LimiterNamespace = {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(input: string, init?: RequestInit): Promise<Response> };
};

/** Returns false when the client exceeded the limit. Fails closed to the local window if the object is unreachable. */
export async function takeToken(ns: LimiterNamespace | undefined, client: string, name: string, max: number, windowMs: number, fallback: () => boolean): Promise<{ ok: boolean; retryAfter?: number }> {
  if (!ns) return { ok: fallback() };
  try {
    const stub = ns.get(ns.idFromName(client));
    const response = await stub.fetch("https://limiter/take", { method: "POST", body: JSON.stringify({ name, max, windowMs }) });
    return (await response.json()) as { ok: boolean; retryAfter?: number };
  } catch {
    return { ok: fallback() };
  }
}
