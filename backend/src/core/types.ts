export type Category = "loudness" | "pitch" | "timbre";

export interface Tag {
  id: number;
  tag: string;
  category: Category;
  usage_count: number;
}

export interface Voice {
  id: number;
  name_cn: string;
  name_en: string;
  avatar_url: string | null;
  features: string[];
  created_at: string;
}

export interface Submission {
  id: number;
  client_uuid: string;
  audio_path: string | null;
  features: string[];
  scores: ScoreEntry[];
  created_at: string;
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
