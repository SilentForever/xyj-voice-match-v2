// 公开：角色 + 词表
import type { FastifyInstance } from "fastify";
import { getAllTags, getAllVoices } from "../core/db.js";

export default async function voiceRoutes(app: FastifyInstance) {
  app.get("/api/voices", async () => getAllVoices());
  app.get("/api/tags", async () => getAllTags());
}
