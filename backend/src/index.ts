// 入口
import Fastify from "fastify";
import multipart from "@fastify/multipart";
import cors from "@fastify/cors";
import { config } from "./core/config.js";
import { seedIfEmpty } from "./core/seed.js";
import referenceTextRoutes from "./routes/reference-text.js";
import voiceRoutes from "./routes/voices.js";
import analyzeRoutes from "./routes/analyze.js";
import adminRoutes from "./routes/admin.js";
import { createRequire } from "node:module";
// 引入 dotenv (config.ts 已 import, 但这里再兜底)
const require = createRequire(import.meta.url);
try { require("dotenv/config"); } catch {}

const app = Fastify({ logger: { transport: { target: "pino-pretty" } } });

await app.register(cors, {
  origin: config.corsOrigins === "*" ? true : config.corsOrigins.split(",").map((s) => s.trim()),
  credentials: true,
});
await app.register(multipart, {
  limits: { fileSize: config.maxAudioBytes, files: 1 },
});

app.get("/api/health", async () => ({ ok: true, backend: config.inferenceBackend }));

await app.register(referenceTextRoutes);
await app.register(voiceRoutes);
await app.register(analyzeRoutes);
await app.register(adminRoutes);

seedIfEmpty();

try {
  await app.listen({ port: config.port, host: config.host });
  app.log.info(`listening on ${config.host}:${config.port} (backend=${config.inferenceBackend})`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
