const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

/** Sliding window per IP, per server instance. Good enough to stop accidental floods, not a DDoS shield. */
export function allowRequest(key: string, limit = 20, now = Date.now()): boolean {
  if (hits.size > 5000) for (const [k, times] of hits) if (now - times[times.length - 1] > WINDOW_MS) hits.delete(k);
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) return false;
  hits.set(key, [...recent, now]);
  return true;
}

export const clientIp = (request: Request) => request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
