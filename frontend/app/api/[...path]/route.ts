// API 路由：单 catch-all 处理所有 /api/* 请求
// App Router 原生：Vercel 会自动识别并部署
import { NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/server/core/config";
import { checkBasicAuth } from "@/lib/server/core/auth";
import { rateLimitAllow } from "@/lib/server/core/limiter";
import {
  createTag,
  createVoice,
  deleteVoiceFull,
  getAllSubmissions,
  getAllTags,
  getAllVoices,
  getTagByName,
  updateVoiceFull,
  upsertSubmission,
  voiceByNameCn,
} from "@/lib/server/core/db";
import { analyzeWavBuffer } from "@/lib/server/models/inference";
import { REFERENCE_TEXT } from "@/lib/server/core/seed-data";
import type { Category } from "@/lib/server/core/types";

export const runtime = "nodejs";
export const maxDuration = 10;

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Id",
  "Access-Control-Max-Age": "86400",
};

function ok(data: any, status = 200) {
  return NextResponse.json(data, { status, headers: CORS });
}

function err(code: string, message: string, status = 400) {
  return NextResponse.json({ detail: { code, message } }, { status, headers: CORS });
}

function notFound() {
  return err("not_found", "路由不存在", 404);
}

function unauthorized() {
  return new NextResponse(JSON.stringify({ detail: "Unauthorized" }), {
    status: 401,
    headers: { ...CORS, "WWW-Authenticate": 'Basic realm="admin"' },
  });
}

async function handle(req: NextRequest, ctx: { params: { path: string[] } }) {
  const path = (ctx.params?.path ?? []).join("/");
  const method = req.method.toUpperCase();

  // /api/health
  if (path === "health" && method === "GET") {
    return ok({
      ok: true,
      backend: config.inferenceBackend,
      vercel: true,
      voices: 7,
      tags: 28,
    });
  }

  // /api/reference-text
  if (path === "reference-text" && method === "GET") {
    return ok({ text: REFERENCE_TEXT });
  }

  // /api/voices
  if (path === "voices" && method === "GET") {
    return ok(getAllVoices());
  }

  // /api/tags
  if (path === "tags" && method === "GET") {
    return ok(getAllTags());
  }

  // /api/analyze
  if (path === "analyze" && method === "POST") {
    const clientId = req.headers.get("x-client-id");
    if (!clientId || !clientId.trim()) {
      return err("no_client_id", "缺少 X-Client-Id", 400);
    }
    if (!rateLimitAllow(clientId, config.rateLimitSeconds)) {
      return err("rate_limited", `${config.rateLimitSeconds}s 内已提交过，请稍候再试`, 429);
    }

    let form: FormData;
    try {
      form = await req.formData();
    } catch (e: any) {
      return err("no_audio", e?.message || "未收到有效表单", 400);
    }
    const file = form.get("audio");
    if (!file || !(file instanceof Blob)) {
      return err("no_audio", "未收到音频", 400);
    }
    if (file.size > config.maxAudioBytes) {
      return err("too_large", `音频超过 ${config.maxAudioBytes} 字节`, 413);
    }
    const buf = Buffer.from(await file.arrayBuffer());

    const timbreTags = getAllTags()
      .filter((t) => t.category === "timbre")
      .map((t) => t.tag);

    const result = analyzeWavBuffer(buf, "", timbreTags);
    if (!result.ok) {
      if (result.error === "silent") {
        return err("silent", "录音太安静，请大声一点再试一次。", 400);
      }
      if (result.error === "bad_format") {
        return err("bad_format", "音频格式错误（需要 16-bit PCM WAV）", 400);
      }
      return err("text_mismatch", result.message, 400);
    }

    const sub = upsertSubmission(clientId, result.features, []);
    return ok({
      features: result.features,
      text_score: result.text_score,
      submission_id: sub.id,
    });
  }

  // /api/admin/*
  if (path.startsWith("admin/")) {
    if (!checkBasicAuth(req.headers)) return unauthorized();
    const sub = path.slice("admin/".length);

    // /api/admin/voices
    if (sub === "voices" && method === "GET") {
      return ok(getAllVoices());
    }
    if (sub === "voices" && method === "POST") {
      const body = await req.json();
      if (!body?.name_cn || !body?.name_en || !Array.isArray(body.features) || body.features.length !== 6) {
        return err("bad_body", "需要 name_cn / name_en / 6 个 features", 400);
      }
      if (voiceByNameCn(body.name_cn)) {
        return err("duplicate", "name_cn 已存在", 400);
      }
      const known = new Set(getAllTags().map((t) => t.tag));
      const missing = body.features.filter((f: string) => !known.has(f));
      if (missing.length) {
        return err("missing_tags", `缺失标签: ${missing.join(", ")}`, 400);
      }
      return ok(createVoice({
        name_cn: body.name_cn,
        name_en: body.name_en,
        avatar_url: body.avatar_url ?? null,
        features: body.features,
      }));
    }

    // /api/admin/voices/:id
    const voiceIdMatch = sub.match(/^voices\/(\d+)$/);
    if (voiceIdMatch) {
      const id = Number(voiceIdMatch[1]);
      if (method === "PUT") {
        const body = await req.json();
        if (!body?.name_cn || !body?.name_en || !Array.isArray(body.features) || body.features.length !== 6) {
          return err("bad_body", "需要 name_cn / name_en / 6 个 features", 400);
        }
        const known = new Set(getAllTags().map((t) => t.tag));
        const missing = body.features.filter((f: string) => !known.has(f));
        if (missing.length) {
          return err("missing_tags", `缺失标签: ${missing.join(", ")}`, 400);
        }
        try {
          return ok(updateVoiceFull(id, {
            name_cn: body.name_cn,
            name_en: body.name_en,
            avatar_url: body.avatar_url ?? null,
            features: body.features,
          }));
        } catch {
          return err("not_found", "voice not found", 404);
        }
      }
      if (method === "DELETE") {
        const ok2 = deleteVoiceFull(id);
        if (!ok2) return err("not_found", "voice not found", 404);
        return ok({ ok: true });
      }
    }

    // /api/admin/tags
    if (sub === "tags" && method === "GET") {
      return ok(getAllTags());
    }
    if (sub === "tags" && method === "POST") {
      const body = await req.json();
      if (!body?.tag) return err("bad_body", "tag required", 400);
      if (!/^(音色|响度|音调)/.test(body.tag)) {
        return err("bad_format", "标签必须以 音色/响度/音调 开头", 400);
      }
      if (getTagByName(body.tag)) return err("duplicate", "tag 已存在", 400);
      const cat: Category = body.category || (body.tag.startsWith("响度") ? "loudness" : body.tag.startsWith("音调") ? "pitch" : "timbre");
      return ok(createTag(body.tag, cat));
    }

    // /api/admin/submissions
    if (sub === "submissions" && method === "GET") {
      return ok(getAllSubmissions().map((s) => ({
        id: s.id,
        client_uuid: s.client_uuid,
        features: s.features,
        top_role: s.scores[0] || null,
        created_at: s.created_at,
      })));
    }
  }

  return notFound();
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
export const PATCH = handle;
export const OPTIONS = async () => {
  return new NextResponse(null, { status: 204, headers: CORS });
};
