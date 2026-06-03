// 文本相似度（与参考文本对比）
function normalize(s: string): string {
  return s.replace(/[，。！？、,!?.\s]+/g, "");
}
function lcsLen(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp: number[] = new Array(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    let prev = 0;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      if (a[i - 1] === b[j - 1]) dp[j] = prev + 1;
      else dp[j] = Math.max(dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}
export function textSimilarity(a: string, b: string): number {
  const A = normalize(a), B = normalize(b);
  if (!A && !B) return 1;
  if (!A || !B) return 0;
  const lcs = lcsLen(A, B);
  return lcs / Math.max(A.length, B.length);
}
