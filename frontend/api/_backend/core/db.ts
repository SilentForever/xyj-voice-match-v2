// Vercel 友好的内存数据层（无 SQLite）
// 预置 28 词 + 7 角色，每次冷启动重新初始化
// 教学演示足够；admin 改动只对当前实例生效（用户知情）

import { PRESET_TAGS, PRESET_VOICES } from "./seed-data.js";
import type { Category, ScoreEntry, Submission, Tag, Voice } from "./types.js";

let tagIdSeq = 1;
let voiceIdSeq = 1;
let submissionIdSeq = 1;

const tags: Tag[] = PRESET_TAGS.map((t) => ({
  id: tagIdSeq++,
  tag: t.tag,
  category: t.category,
  usage_count: 0,
}));

const voices: Voice[] = PRESET_VOICES.map((v) => ({
  ...v,
  id: voiceIdSeq++,
  created_at: new Date().toISOString(),
}));

const submissions: Submission[] = [];

// ---------- Tag ----------
export function getAllTags(): Tag[] {
  return [...tags].sort((a, b) => a.category.localeCompare(b.category) || a.id - b.id);
}
export function getTagByName(name: string): Tag | undefined {
  return tags.find((t) => t.tag === name);
}
export function getTagById(id: number): Tag | undefined {
  return tags.find((t) => t.id === id);
}
export function createTag(name: string, category: Category): Tag {
  const t: Tag = { id: tagIdSeq++, tag: name, category, usage_count: 0 };
  tags.push(t);
  return t;
}
export function bumpTagUsage(tagNames: string[], delta: number): void {
  for (const name of tagNames) {
    const t = tags.find((x) => x.tag === name);
    if (t) t.usage_count = Math.max(0, t.usage_count + delta);
  }
}

// ---------- Voice ----------
export function getAllVoices(): Voice[] {
  return [...voices].sort((a, b) => a.id - b.id);
}
export function getVoiceById(id: number): Voice | undefined {
  return voices.find((v) => v.id === id);
}
export function voiceByNameCn(name: string): Voice | undefined {
  return voices.find((v) => v.name_cn === name);
}
export function createVoice(v: Omit<Voice, "id" | "created_at">): Voice {
  const voice: Voice = { ...v, id: voiceIdSeq++, created_at: new Date().toISOString() };
  voices.push(voice);
  bumpTagUsage(v.features, +1);
  return voice;
}
export function updateVoiceFull(id: number, v: Omit<Voice, "id" | "created_at">): Voice {
  const idx = voices.findIndex((x) => x.id === id);
  if (idx < 0) throw new Error("voice not found");
  const old = voices[idx];
  bumpTagUsage(old.features, -1);
  const updated: Voice = { ...v, id, created_at: old.created_at };
  voices[idx] = updated;
  bumpTagUsage(v.features, +1);
  return updated;
}
export function deleteVoiceFull(id: number): boolean {
  const idx = voices.findIndex((v) => v.id === id);
  if (idx < 0) return false;
  bumpTagUsage(voices[idx].features, -1);
  voices.splice(idx, 1);
  return true;
}

// ---------- Submission ----------
export function upsertSubmission(
  clientUuid: string,
  features: string[],
  scores: ScoreEntry[],
): Submission {
  const existing = submissions.find((s) => s.client_uuid === clientUuid);
  if (existing) {
    existing.features = features;
    existing.scores = scores;
    return existing;
  }
  const sub: Submission = {
    id: submissionIdSeq++,
    client_uuid: clientUuid,
    audio_url: null,
    features,
    scores,
    created_at: new Date().toISOString(),
  };
  submissions.push(sub);
  return sub;
}
export function getAllSubmissions(): Submission[] {
  return [...submissions].sort((a, b) => b.id - a.id);
}
