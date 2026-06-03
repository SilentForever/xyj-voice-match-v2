// Jaccard 相似系数 + 角色匹配
import type { ScoreEntry, Voice } from "./types.js";

export function jaccard(a: string[], b: string[]): { score: number; inter: string[]; union: string[] } {
  const sa = new Set(a);
  const sb = new Set(b);
  const inter: string[] = [];
  const union = new Set<string>();
  for (const x of sa) {
    union.add(x);
    if (sb.has(x)) inter.push(x);
  }
  for (const x of sb) union.add(x);
  if (union.size === 0) return { score: 0, inter: [], union: [] };
  return { score: inter.length / union.size, inter: inter.sort(), union: Array.from(union).sort() };
}

export function matchAll(my: string[], voices: Voice[]): ScoreEntry[] {
  const out: ScoreEntry[] = voices.map((v) => {
    const { score, inter, union } = jaccard(my, v.features);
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
