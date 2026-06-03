// SQLite + better-sqlite3 极简数据层
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import type { Category, ScoreEntry, Submission, Tag, Voice } from "./types.js";

function ensureDir(p: string) {
  const d = path.dirname(p);
  if (d && !fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}
ensureDir(config.dbPath);
ensureDir(config.audioDir + "/");

const db = new Database(config.dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tag TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  usage_count INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS voices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name_cn TEXT UNIQUE NOT NULL,
  name_en TEXT UNIQUE NOT NULL,
  avatar_url TEXT,
  features TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_uuid TEXT UNIQUE NOT NULL,
  audio_path TEXT,
  features TEXT NOT NULL,
  scores TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tags_category ON tags(category);
CREATE INDEX IF NOT EXISTS idx_submissions_uuid ON submissions(client_uuid);
`);

// ---------- Repos ----------
const tagByName = db.prepare<[string], Tag>("SELECT * FROM tags WHERE tag = ?");
const allTags = db.prepare<[], Tag>("SELECT * FROM tags ORDER BY category, id");
const insertTag = db.prepare(
  "INSERT INTO tags (tag, category, usage_count) VALUES (?, ?, 0)"
);
const bumpTag = db.prepare<[number, number]>(
  "UPDATE tags SET usage_count = MAX(0, usage_count + ?) WHERE id = ?"
);

const insertVoice = db.prepare<
  [string, string, string | null, string, string]
>(
  "INSERT INTO voices (name_cn, name_en, avatar_url, features, created_at) VALUES (?, ?, ?, ?, ?)"
);
const getVoice = db.prepare<[number], Voice>("SELECT * FROM voices WHERE id = ?");
const voiceByCn = db.prepare<[string], Voice>(
  "SELECT * FROM voices WHERE name_cn = ?"
);
const allVoices = db.prepare<[], Voice>("SELECT * FROM voices ORDER BY id");
const updateVoice = db.prepare<
  [string, string, string | null, string, number]
>(
  "UPDATE voices SET name_cn=?, name_en=?, avatar_url=?, features=? WHERE id=?"
);
const deleteVoice = db.prepare<[number]>("DELETE FROM voices WHERE id=?");

const insertSubmission = db.prepare<
  [string, string | null, string, string, string]
>(
  "INSERT INTO submissions (client_uuid, audio_path, features, scores, created_at) VALUES (?, ?, ?, ?, ?)"
);
const getSubmissionByUuid = db.prepare<[string], Submission>(
  "SELECT * FROM submissions WHERE client_uuid = ?"
);
const updateSubmission = db.prepare<
  [string | null, string, string, string]
>(
  "UPDATE submissions SET audio_path=?, features=?, scores=? WHERE client_uuid=?"
);
const allSubmissions = db.prepare<[], Submission>(
  "SELECT * FROM submissions ORDER BY id DESC"
);

function rowToVoice(row: Voice): Voice {
  return { ...row, features: JSON.parse(row.features as any) };
}
function rowToSubmission(row: Submission): Submission {
  return {
    ...row,
    features: JSON.parse(row.features as any),
    scores: JSON.parse(row.scores as any),
  };
}

// ---------- Public API ----------
export function getAllTags(): Tag[] {
  return allTags.all();
}
export function getTagByName(name: string): Tag | undefined {
  return tagByName.get(name);
}
export function getTagById(id: number): Tag | undefined {
  return db.prepare<[number], Tag>("SELECT * FROM tags WHERE id=?").get(id);
}
export function createTag(name: string, category: Category): Tag {
  const info = insertTag.run(name, category);
  return getTagById(Number(info.lastInsertRowid))!;
}
export function bumpTagUsage(tags: string[], delta: number) {
  for (const t of tags) {
    const row = tagByName.get(t);
    if (row) bumpTag.run(delta, row.id);
  }
}

export function getAllVoices(): Voice[] {
  return allVoices.all().map(rowToVoice);
}
export function getAllVoicesRaw(): Voice[] {
  return allVoices.all().map(rowToVoice);
}
export function getVoiceById(id: number): Voice | undefined {
  const r = getVoice.get(id);
  return r ? rowToVoice(r) : undefined;
}
export function createVoice(v: Omit<Voice, "id" | "created_at">): Voice {
  const now = new Date().toISOString();
  const info = insertVoice.run(
    v.name_cn,
    v.name_en,
    v.avatar_url ?? null,
    JSON.stringify(v.features),
    now
  );
  bumpTagUsage(v.features, +1);
  return getVoiceById(Number(info.lastInsertRowid))!;
}
export function updateVoiceFull(id: number, v: Omit<Voice, "id" | "created_at">): Voice {
  const old = getVoiceById(id);
  if (!old) throw new Error("voice not found");
  bumpTagUsage(old.features, -1);
  updateVoice.run(
    v.name_cn,
    v.name_en,
    v.avatar_url ?? null,
    JSON.stringify(v.features),
    id
  );
  bumpTagUsage(v.features, +1);
  return getVoiceById(id)!;
}
export function deleteVoiceFull(id: number): boolean {
  const old = getVoiceById(id);
  if (!old) return false;
  bumpTagUsage(old.features, -1);
  deleteVoice.run(id);
  return true;
}
export function voiceByNameCn(name: string): Voice | undefined {
  const r = voiceByCn.get(name);
  return r ? rowToVoice(r) : undefined;
}

export function upsertSubmission(
  clientUuid: string,
  audioPath: string | null,
  features: string[],
  scores: ScoreEntry[]
): Submission {
  const now = new Date().toISOString();
  const existing = getSubmissionByUuid.get(clientUuid);
  if (existing) {
    updateSubmission.run(
      audioPath,
      JSON.stringify(features),
      JSON.stringify(scores),
      clientUuid
    );
    return getSubmissionByUuid.get(clientUuid)!;
  }
  insertSubmission.run(
    clientUuid,
    audioPath,
    JSON.stringify(features),
    JSON.stringify(scores),
    now
  );
  return getSubmissionByUuid.get(clientUuid)!;
}

export function getAllSubmissions(): Submission[] {
  return allSubmissions.all().map(rowToSubmission);
}

export default db;
