// Fastify app builder（Vercel 适配）
// 不调 listen()，由 api/index.ts 包成 Vercel Function
import Fastify from "fastify";
import multipart from "@fastify/multipart";
import cors from "@fastify/cors";
import { config } from "./core/config.js";
import referenceTextRoutes from "./routes/reference-text.js";
import voiceRoutes from "./routes/voices.js";
import analyzeRoutes from "./routes/analyze.js";
import adminRoutes from "./routes/admin.js";

let appInstance: any = null;

export async function buildApp() {
  if (appInstance) return appInstance;

  const app = Fastify({
    logger: false, // Vercel 容器里 pino-pretty 会有问题
    bodyLimit: config.maxAudioBytes + 1024,
  });

  await app.register(cors, {
    origin: config.corsOrigins === "*" ? true : config.corsOrigins.split(",").map((s) => s.trim()),
    credentials: true,
  });
  await app.register(multipart, {
    limits: { fileSize: config.maxAudioBytes, files: 1 },
  });

  app.get("/api/health", async () => ({
    ok: true,
    backend: config.inferenceBackend,
    vercel: true,
    voices: 7,
    tags: 28,
  }));

  await app.register(referenceTextRoutes);
  await app.register(voiceRoutes);
  await app.register(analyzeRoutes);
  await app.register(adminRoutes);

  await app.ready();
  appInstance = app;
  return app;
}
