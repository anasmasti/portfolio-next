// An in-process guard for a single Node instance. Distributed hosting must also
// enforce a durable rate limit at the existing delivery service or reverse proxy.
const attempts = new Map<string, { count: number; expires: number }>();
const WINDOW = 15 * 60 * 1000;
export function allowContact(key: string, now = Date.now()): boolean {
  // Each new entry has the same fixed lifetime, so the oldest expires first.
  for (const [id, entry] of attempts) {
    if (entry.expires > now) break;
    attempts.delete(id);
  }
  const existing = attempts.get(key);
  if (existing && existing.expires > now) {
    if (existing.count >= 5) return false;
    existing.count++;
    return true;
  }
  if (existing) attempts.delete(key);
  // Bound memory even under many distinct submitted addresses.
  if (attempts.size >= 5000) return false;
  attempts.set(key, { count: 1, expires: now + WINDOW });
  return true;
}
