export const API_BASE: string =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_BASE) ||
  "http://127.0.0.1:8000";

export const ADMIN_USER: string =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_ADMIN_USER) ||
  "admin";

export const ADMIN_PASS: string =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_ADMIN_PASS) ||
  "admin123";

export const CLIENT_ID_KEY = "xyj_client_id";

export function getOrCreateClientId(): string {
  if (typeof window === "undefined") return "ssr";
  let id = localStorage.getItem(CLIENT_ID_KEY);
  if (!id) {
    id =
      (window.crypto && "randomUUID" in window.crypto
        ? window.crypto.randomUUID()
        : Math.random().toString(36).slice(2) + Date.now().toString(36));
    localStorage.setItem(CLIENT_ID_KEY, id);
  }
  return id;
}

export interface Voice {
  id: number;
  name_cn: string;
  name_en: string;
  avatar_url: string | null;
  features: string[];
}

export interface ScoreEntry {
  role_id: number;
  name_cn: string;
  name_en: string;
  jaccard: number;
  intersection: string[];
  union: string[];
}

export interface AnalyzeResult {
  features: string[];
  scores: ScoreEntry[];
  text_score?: number;
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail: any = null;
    try {
      detail = await res.json();
    } catch {}
    const code = (detail && detail.detail && detail.detail.code) || res.statusText;
    const err = new Error(code);
    (err as any).status = res.status;
    (err as any).detail = detail;
    throw err;
  }
  return (await res.json()) as T;
}

export async function getReferenceText(): Promise<string> {
  const r = await fetch(`${API_BASE}/api/reference-text`);
  const j = await handle<{ text: string }>(r);
  return j.text;
}

export async function getVoices(): Promise<Voice[]> {
  const r = await fetch(`${API_BASE}/api/voices`);
  return handle<Voice[]>(r);
}

export interface TagItem {
  id: number;
  tag: string;
  category: "loudness" | "pitch" | "timbre";
  usage_count: number;
}

export async function getTags(): Promise<TagItem[]> {
  const r = await fetch(`${API_BASE}/api/tags`);
  return handle<TagItem[]>(r);
}

export async function analyze(blob: Blob, clientId: string): Promise<AnalyzeResult> {
  const form = new FormData();
  form.append("audio", blob, "recording.webm");
  const r = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    headers: { "X-Client-Id": clientId },
    body: form,
  });
  return handle<AnalyzeResult>(r);
}

function authHeader(): string {
  return "Basic " + btoa(`${ADMIN_USER}:${ADMIN_PASS}`);
}

export async function adminListVoices(): Promise<Voice[]> {
  const r = await fetch(`${API_BASE}/api/admin/voices`, { headers: { Authorization: authHeader() } });
  return handle<Voice[]>(r);
}

export async function adminCreateVoice(v: Omit<Voice, "id">): Promise<{ id: number }> {
  const r = await fetch(`${API_BASE}/api/admin/voices`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: authHeader() },
    body: JSON.stringify(v),
  });
  return handle(r);
}

export async function adminUpdateVoice(id: number, v: Omit<Voice, "id">): Promise<{ id: number }> {
  const r = await fetch(`${API_BASE}/api/admin/voices/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: authHeader() },
    body: JSON.stringify(v),
  });
  return handle(r);
}

export async function adminDeleteVoice(id: number): Promise<{ ok: true }> {
  const r = await fetch(`${API_BASE}/api/admin/voices/${id}`, {
    method: "DELETE",
    headers: { Authorization: authHeader() },
  });
  return handle(r);
}

export async function adminListTags(): Promise<TagItem[]> {
  const r = await fetch(`${API_BASE}/api/admin/tags`, { headers: { Authorization: authHeader() } });
  return handle<TagItem[]>(r);
}

export async function adminCreateTag(tag: string, category: "loudness" | "pitch" | "timbre") {
  const r = await fetch(`${API_BASE}/api/admin/tags`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: authHeader() },
    body: JSON.stringify({ tag, category }),
  });
  return handle(r);
}

export interface SubmissionRow {
  id: number;
  client_uuid: string;
  features: string[];
  top_role: ScoreEntry | null;
  created_at: string;
}

export async function adminListSubmissions(): Promise<SubmissionRow[]> {
  const r = await fetch(`${API_BASE}/api/admin/submissions`, { headers: { Authorization: authHeader() } });
  return handle<SubmissionRow[]>(r);
}
