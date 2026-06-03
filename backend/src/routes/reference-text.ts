// 公开：参考文本
import type { FastifyInstance } from "fastify";
import { REFERENCE_TEXT } from "../core/seed-data.js";

export default async function referenceTextRoutes(app: FastifyInstance) {
  app.get("/api/reference-text", async () => ({ text: REFERENCE_TEXT }));
}
