// Admin CRUD
import type { FastifyInstance } from "fastify";
import { checkBasicAuth } from "../core/auth.js";
import {
  createTag,
  createVoice,
  deleteVoiceFull,
  getAllSubmissions,
  getAllTags,
  getAllVoices,
  getTagByName,
  updateVoiceFull,
  voiceByNameCn,
} from "../core/db.js";
import type { Category } from "../core/types.js";

interface VoiceBody {
  name_cn: string;
  name_en: string;
  avatar_url: string | null;
  features: string[];
}
interface TagBody {
  tag: string;
  category: Category;
}

function autoCategory(tag: string): Category {
  if (tag.startsWith("响度")) return "loudness";
  if (tag.startsWith("音调")) return "pitch";
  return "timbre";
}

function unauthorized(reply: any) {
  reply.code(401).header("WWW-Authenticate", 'Basic realm="admin"').send({ detail: "Unauthorized" });
}

export default async function adminRoutes(app: FastifyInstance) {
  app.get("/api/admin/voices", async (req, reply) => {
    if (!checkBasicAuth(req.headers)) return unauthorized(reply);
    return getAllVoices();
  });
  app.post("/api/admin/voices", async (req, reply) => {
    if (!checkBasicAuth(req.headers)) return unauthorized(reply);
    const body = req.body as VoiceBody;
    if (!body?.name_cn || !body?.name_en || !Array.isArray(body.features) || body.features.length !== 6) {
      return reply.code(400).send({ detail: "需要 name_cn / name_en / 6 个 features" });
    }
    if (voiceByNameCn(body.name_cn)) {
      return reply.code(400).send({ detail: "name_cn 已存在" });
    }
    const known = new Set(getAllTags().map((t) => t.tag));
    const missing = body.features.filter((f) => !known.has(f));
    if (missing.length) {
      return reply.code(400).send({ detail: { code: "missing_tags", missing } });
    }
    return createVoice({
      name_cn: body.name_cn,
      name_en: body.name_en,
      avatar_url: body.avatar_url ?? null,
      features: body.features,
    });
  });
  app.put<{ Params: { id: string } }>("/api/admin/voices/:id", async (req, reply) => {
    if (!checkBasicAuth(req.headers)) return unauthorized(reply);
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return reply.code(400).send({ detail: "bad id" });
    const body = req.body as VoiceBody;
    if (!body?.name_cn || !body?.name_en || !Array.isArray(body.features) || body.features.length !== 6) {
      return reply.code(400).send({ detail: "需要 name_cn / name_en / 6 个 features" });
    }
    const known = new Set(getAllTags().map((t) => t.tag));
    const missing = body.features.filter((f) => !known.has(f));
    if (missing.length) {
      return reply.code(400).send({ detail: { code: "missing_tags", missing } });
    }
    try {
      return updateVoiceFull(id, {
        name_cn: body.name_cn,
        name_en: body.name_en,
        avatar_url: body.avatar_url ?? null,
        features: body.features,
      });
    } catch {
      return reply.code(404).send({ detail: "voice not found" });
    }
  });
  app.delete<{ Params: { id: string } }>("/api/admin/voices/:id", async (req, reply) => {
    if (!checkBasicAuth(req.headers)) return unauthorized(reply);
    const id = Number(req.params.id);
    const ok = deleteVoiceFull(id);
    if (!ok) return reply.code(404).send({ detail: "voice not found" });
    return { ok: true };
  });
  app.get("/api/admin/tags", async (req, reply) => {
    if (!checkBasicAuth(req.headers)) return unauthorized(reply);
    return getAllTags();
  });
  app.post("/api/admin/tags", async (req, reply) => {
    if (!checkBasicAuth(req.headers)) return unauthorized(reply);
    const body = req.body as TagBody;
    if (!body?.tag) return reply.code(400).send({ detail: "tag required" });
    if (!/^(音色|响度|音调)/.test(body.tag)) {
      return reply.code(400).send({ detail: "标签必须以 音色/响度/音调 开头" });
    }
    if (getTagByName(body.tag)) return reply.code(400).send({ detail: "tag 已存在" });
    const cat = body.category || autoCategory(body.tag);
    return createTag(body.tag, cat);
  });
  app.get("/api/admin/submissions", async (req, reply) => {
    if (!checkBasicAuth(req.headers)) return unauthorized(reply);
    return getAllSubmissions().map((s) => ({
      id: s.id,
      client_uuid: s.client_uuid,
      features: s.features,
      top_role: s.scores[0] || null,
      created_at: s.created_at,
    }));
  });
}
