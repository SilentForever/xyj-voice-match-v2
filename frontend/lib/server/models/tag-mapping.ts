// 特征 → 6 维音色标签
import type { Features } from "./features";

const LOUDNESS_BINS: [number, string][] = [
  [0.08, "响度大"],
  [0.03, "响度中"],
  [0.0, "响度小"],
];

const PITCH_BINS: [number, string][] = [
  [260, "音调极高"],
  [200, "音调高"],
  [140, "音调中"],
  [0, "音调低"],
];

export function mapLoudness(rms: number): string {
  for (const [thr, tag] of LOUDNESS_BINS) if (rms >= thr) return tag;
  return "响度小";
}

export function mapPitch(f0: number): string {
  if (f0 <= 0) return "音调中";
  for (const [thr, tag] of PITCH_BINS) if (f0 >= thr) return tag;
  return "音调低";
}

const TIMBRE_BIAS: Record<string, ["zcr" | "centroid" | "mfcc2", number]> = {
  "音色尖锐": ["zcr", 0.15],
  "音色明亮": ["centroid", 2500],
  "音色清脆": ["zcr", 0.08],
  "音色穿透力强": ["centroid", 3000],
  "音色柔和": ["zcr", 0.02],
  "音色圆润": ["centroid", 1500],
  "音色沉稳": ["centroid", 1100],
  "音色字正腔圆": ["zcr", 0.04],
  "音色低沉": ["centroid", 700],
  "音色浑厚": ["centroid", 900],
  "音色略带鼻音": ["mfcc2", 5.0],
  "音色厚重": ["centroid", 950],
  "音色质感沉稳": ["centroid", 1050],
  "音色威严": ["centroid", 1300],
  "音色庄重": ["centroid", 1250],
  "音色平稳": ["zcr", 0.03],
  "音色略带官腔": ["mfcc2", 2.0],
  "音色端庄": ["centroid", 1400],
  "音色空灵": ["centroid", 2300],
  "音色舒缓平和": ["zcr", 0.025],
  "音色稚嫩": ["centroid", 2700],
  "音色温婉": ["centroid", 1600],
};

function scoreTag(tag: string, f: Features): number {
  const bias = TIMBRE_BIAS[tag];
  if (!bias) return 0;
  const [k, target] = bias;
  let val = 0;
  if (k === "zcr") val = f.zcr;
  else if (k === "centroid") val = f.spectral_centroid;
  else val = Math.abs(f.mfcc[1] || 0);
  const dist = Math.abs(val - target) / (target + 1e-3);
  return Math.max(0, 1 - dist);
}

export function mapFeatures(f: Features, timbreTags: string[], seed: number = Date.now()): string[] {
  const loud = mapLoudness(f.rms);
  const pitch = mapPitch(f.f0_mean);
  const pool = timbreTags.filter((t) => !t.startsWith("响度") && !t.startsWith("音调"));
  const scored = pool.map((t) => ({ t, s: scoreTag(t, f) }));
  scored.sort((a, b) => b.s - a.s);
  let top = scored.slice(0, 4).map((x) => x.t);
  if (top.every((_, i) => (scored[i]?.s ?? 0) < 1e-3)) {
    let s = seed;
    const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    top = pool.slice(0, 4);
  }
  return [loud, pitch, ...top];
}
