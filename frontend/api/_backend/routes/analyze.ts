// 公开：录音分析（Vercel 版：直接处理 WAV Buffer，存内存）
import type { FastifyInstance } from "fastify";
import { config } from "../core/config.js";
import { getAllTags, upsertSubmission } from "../core/db.js";
import { rateLimitAllow } from "../core/limiter.js";
import { analyzeWavBuffer } from "../models/inference.js";

export default async function analyzeRoutes(app: FastifyInstance) {
  app.post("/api/analyze", async (req, reply) => {
    const startAll = Date.now();

    const clientId = req.headers["x-client-id"];
    if (!clientId || typeof clientId !== "string" || !clientId.trim()) {
      return reply.code(400).send({ detail: { code: "no_client_id", message: "缺少 X-Client-Id" } });
    }
    if (!rateLimitAllow(clientId, config.rateLimitSeconds)) {
      return reply.code(429).send({
        detail: { code: "rate_limited", message: `${config.rateLimitSeconds}s 内已提交过，请稍候再试` },
      });
    }

    try {
      let data;
      try {
        data = await req.file({ limits: { fileSize: config.maxAudioBytes } });
      } catch (e: any) {
        return reply.code(400).send({ detail: { code: "no_audio", message: e?.message || "未收到有效音频" } });
      }
      if (!data) {
        return reply.code(400).send({ detail: { code: "no_audio", message: "未收到音频" } });
      }

      // 直接读 Buffer（不落盘）
      const wavBuf = await data.toBuffer();

      const timbreTags = getAllTags()
        .filter((t) => t.category === "timbre")
        .map((t) => t.tag);

      const result = analyzeWavBuffer(wavBuf, "", timbreTags);
      if (!result.ok) {
        if (result.error === "silent") {
          return reply.code(400).send({ detail: { code: "silent", message: "录音太安静，请大声一点再试一次。" } });
        }
        if (result.error === "bad_format") {
          return reply.code(400).send({ detail: { code: "bad_format", message: "音频格式错误（需要 16-bit PCM WAV）" } });
        }
        return reply.code(400).send({
          detail: { code: "text_mismatch", message: result.message, text_score: result.text_score },
        });
      }

      // 落库（内存）：只记录特征，不计算 Jaccard（前端来做）
      const sub = upsertSubmission(clientId, result.features, []);

      return {
        features: result.features,
        text_score: result.text_score,
        submission_id: sub.id,
        elapsed_ms: Date.now() - startAll,
      };
    } catch (e: any) {
      app.log.error(e);
      return reply.code(500).send({ detail: { code: "internal", message: e?.message || "server error" } });
    }
  });
}
