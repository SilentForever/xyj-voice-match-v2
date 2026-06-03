// 推理门面
import fs from "node:fs";
import { config } from "../core/config.js";
import { extractFromWavPath, isSilent, type Features } from "./features.js";
import { decodeAnyToWav, decodeWav } from "./wav.js";
import { textSimilarity } from "./text-match.js";
import { mapFeatures } from "./tag-mapping.js";

export type AnalyzeOutcome =
  | { ok: true; features: string[]; text: string; text_score: number; feats_raw: Features }
  | { ok: false; error: "silent" | "text_mismatch"; text?: string; text_score?: number };

async function ensureWav(srcPath: string): Promise<string> {
  if (srcPath.toLowerCase().endsWith(".wav")) return srcPath;
  return await decodeAnyToWav(srcPath);
}

export async function analyzeAudio(
  audioPath: string,
  referenceText: string,
  timbreTags: string[]
): Promise<AnalyzeOutcome> {
  let wavPath: string;
  try {
    wavPath = await ensureWav(audioPath);
  } catch (e) {
    // 兜底：直接尝试当作 wav 读
    wavPath = audioPath;
  }
  const audio = decodeWav(wavPath);
  if (isSilent(audio.samples, config.silenceRmsThreshold)) {
    return { ok: false, error: "silent" };
  }
  const feats = extractFromWavPath(wavPath);
  // mock 模式：把 text_score 视为 1.0，文本校验跳过
  const textScore = config.inferenceBackend === "real" ? textSimilarity("", referenceText) : 1.0;
  if (config.inferenceBackend === "real" && textScore < config.textMatchThreshold) {
    return { ok: false, error: "text_mismatch", text_score: textScore };
  }
  const features = mapFeatures(feats, timbreTags);
  // 清理临时 wav
  if (wavPath !== audioPath) {
    try { fs.unlinkSync(wavPath); } catch {}
  }
  return { ok: true, features, text: referenceText, text_score: textScore, feats_raw: feats };
}
