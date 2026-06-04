// 极简令牌桶限流：每 client_uuid N 秒内最多 1 次
// Vercel 函数无状态：在每个实例的 module 作用域内有效
// 同一实例上 50 个学生都能被限住；跨实例失效
// 教学演示够用；生产建议用 Vercel KV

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
