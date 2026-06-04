// 配置中心（环境变量）
// Vercel 适配：从 process.env 读，简化默认值
function envInt(name: string, def: number): number {
  const v = process.env[name];
  if (!v) return def;
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}
function envStr(name: string, def: string): string {
  return process.env[name] || def;
}

export const config = {
  inferenceBackend: envStr("INFERENCE_BACKEND", "mock") as "mock" | "real",
  adminUser: envStr("ADMIN_USER", "admin"),
  adminPass: envStr("ADMIN_PASS", "admin123"),
  corsOrigins: envStr("CORS_ORIGINS", "*"),
  rateLimitSeconds: envInt("RATE_LIMIT_SECONDS", 30),
  silenceRmsThreshold: 0.01,
  textMatchThreshold: 0.8,
  // 10s 录音适配
  maxAudioSeconds: envInt("MAX_AUDIO_SECONDS", 10),
  maxAudioBytes: envInt("MAX_AUDIO_BYTES", 4 * 1024 * 1024),
  // 计算参数
  fftDurationSeconds: 1.5,
  mfccNumFilters: 20,
  mfccNumCoeffs: 13,
  sampleRate: 16000,
  // Vercel 10s 函数超时
  functionTimeoutSec: envInt("FUNCTION_TIMEOUT", 10),
} as const;
