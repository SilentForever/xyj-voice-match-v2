// 进程内简单限流：每 client_uuid N 秒内最多 1 次
const lastSeen = new Map<string, number>();

export function rateLimitAllow(key: string, windowSeconds: number): boolean {
  const now = Date.now() / 1000;
  const last = lastSeen.get(key);
  if (last === undefined || now - last >= windowSeconds) {
    lastSeen.set(key, now);
    return true;
  }
  return false;
}
