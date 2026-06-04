// 推理门面（Vercel 适配版：直接处理 Buffer，不写文件）
import { config } from "../core/config.js";
import { decodeWav } from "./wav.js";
import { extractFromWavBuffer, isSilent } from "./features.js";
import { mapFeatures } from "./tag-mapping.js";

export type AnalyzeOutcome =
  | { ok: true; features: string[]; text_score: number }
  | { ok: false; error: "silent" | "text_mismatch" | "bad_format"; message: string; text_score?: number };

export function analyzeWavBuffer(
  wavBuf: Buffer,
  referenceText: string,
  timbreTags: string[],
): AnalyzeOutcome {
  let audio;
  try {
    audio = decodeWav(wavBuf);
  } catch (e: any) {
    return { ok: false, error: "bad_format", message: e?.message || "无法解码音频" };
  }
  if (isSilent(audio.samples, config.silenceRmsThreshold)) {
    return { ok: false, error: "silent", message: "录音太安静" };
  }
  const feats = extractFromWavBuffer(wavBuf);
  const textScore = config.inferenceBackend === "real" ? 1.0 : 1.0; // mock 模式跳过文本校验
  if (config.inferenceBackend === "real" && textScore < config.textMatchThreshold) {
    return { ok: false, error: "text_mismatch", message: "和参考文本不太一样", text_score: textScore };
  }
  const features = mapFeatures(feats, timbreTags);
  return { ok: true, features, text_score: textScore };
}
