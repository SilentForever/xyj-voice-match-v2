// 公开：录音分析（只做音频处理，Jaccard 计算移至前端）
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { config } from "../core/config.js";
import { getAllTags, upsertSubmission } from "../core/db.js";
import { rateLimitAllow } from "../core/limiter.js";
import { analyzeAudio } from "../models/inference.js";
import { REFERENCE_TEXT } from "../core/seed-data.js";

export default async function analyzeRoutes(app: FastifyInstance) {
  app.post("/api/analyze", async (req, reply) => {
    const clientId = req.headers["x-client-id"];
    if (!clientId || typeof clientId !== "string" || !clientId.trim()) {
      return reply.code(400).send({ detail: { code: "no_client_id", message: "缺少 X-Client-Id" } });
    }
    if (!rateLimitAllow(clientId, config.rateLimitSeconds)) {
      return reply.code(429).send({
        detail: { code: "rate_limited", message: `${config.rateLimitSeconds}s 内已提交过，请稍候再试` },
      });
    }

    let savedPath: string | null = null;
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

      const ext = path.extname(data.filename || "") || ".webm";
      const fname = `${crypto.randomBytes(12).toString("hex")}${ext}`;
      savedPath = path.join(config.audioDir, fname);
      await fs.promises.mkdir(config.audioDir, { recursive: true });
      const out = fs.createWriteStream(savedPath);
      await new Promise<void>((resolve, reject) => {
        data.file.pipe(out);
        data.file.on("error", reject);
        out.on("error", reject);
        out.on("finish", resolve); // 等写入流 flush 到磁盘
      });

      const timbreTags = getAllTags()
        .filter((t) => t.category === "timbre")
        .map((t) => t.tag);

      const result = await analyzeAudio(savedPath, REFERENCE_TEXT, timbreTags);
      if (!result.ok) {
        try { fs.unlinkSync(savedPath); } catch {}
        if (result.error === "silent") {
          return reply.code(400).send({ detail: { code: "silent", message: "录音太安静" } });
        }
        return reply.code(400).send({
          detail: { code: "text_mismatch", message: "和参考文本不太一样", text_score: result.text_score },
        });
      }

      // 落库：只记录特征，不计算 Jaccard（前端来做）
      const sub = upsertSubmission(clientId, savedPath, result.features, []);

      return {
        features: result.features,
        text_score: result.text_score,
        submission_id: sub.id,
      };
    } catch (e: any) {
      if (savedPath) try { fs.unlinkSync(savedPath); } catch {}
      app.log.error(e);
      return reply.code(500).send({ detail: { code: "internal", message: e?.message || "server error" } });
    }
  });
}