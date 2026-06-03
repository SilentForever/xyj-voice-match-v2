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
  maxAudioSeconds: 10,
  maxAudioBytes: 8 * 1024 * 1024,
  dataDir: "data",
  audioDir: "data/audios",
  dbPath: "data/app.db",
} as const;
