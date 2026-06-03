// 配置中心（环境变量）
import "dotenv/config";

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
  port: envInt("PORT", 8000),
  host: envStr("HOST", "0.0.0.0"),
  inferenceBackend: envStr("INFERENCE_BACKEND", "mock") as "mock" | "real",
  adminUser: envStr("ADMIN_USER", "admin"),
  adminPass: envStr("ADMIN_PASS", "admin123"),
  corsOrigins: envStr("CORS_ORIGINS", "*"),
  rateLimitSeconds: envInt("RATE_LIMIT_SECONDS", 60),
  silenceRmsThreshold: 0.01,
  textMatchThreshold: 0.8,
  maxAudioSeconds: envInt("MAX_AUDIO_SECONDS", 7), // 2C2G 适配：10→7s
  maxAudioBytes: envInt("MAX_AUDIO_BYTES", 4 * 1024 * 1024), // 2C2G 适配：8→4MB
  // 2C2G 适配：计算量敏感参数
  fftDurationSeconds: 1.5, // 分析用前 1.5s 音频（原 2s）
  mfccNumFilters: 20, // 原 26→20
  mfccNumCoeffs: 13, // 保持
  sampleRate: 16000, // 固定 16kHz 省计算
  dataDir: "data",
  audioDir: "data/audios",
  dbPath: "data/app.db",
} as const;
