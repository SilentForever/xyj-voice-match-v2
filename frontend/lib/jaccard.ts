// Jaccard 相似系数（纯 TS，无依赖）
// 供前端本地计算，无需请求后端

export interface ScoreEntry {
  role_id: number;
  name_cn: string;
  name_en: string;
  jaccard: number;
  intersection: string[];
  union: string[];
}

export interface Voice {
  id: number;
  name_cn: string;
  name_en: string;
  avatar_url: string | null;
  features: string[];
}

function jaccardCore(a: Set<string>, b: Set<string>): { score: number; inter: string[]; union: string[] } {
  const inter: string[] = [];
  const union = new Set<string>();
  for (const x of a) {
    union.add(x);
    if (b.has(x)) inter.push(x);
  }
  for (const x of b) union.add(x);
  if (union.size === 0) return { score: 0, inter: [], union: [] };
  return {
    score: inter.length / union.size,
    inter: inter.slice().sort(),
    union: Array.from(union).sort(),
  };
}

export function matchAll(myFeatures: string[], voices: Voice[]): ScoreEntry[] {
  const mySet = new Set(myFeatures);
  const out: ScoreEntry[] = voices.map((v) => {
    const { score, inter, union } = jaccardCore(mySet, new Set(v.features));
    return {
      role_id: v.id,
      name_cn: v.name_cn,
      name_en: v.name_en,
      jaccard: Math.round(score * 10000) / 10000,
      intersection: inter,
      union,
    };
  });
  out.sort((a, b) => b.jaccard - a.jaccard);
  return out;
}

// 内部使用：导出 Voice 类型供 api.ts 使用
export type { Voice as VoiceProfile };
