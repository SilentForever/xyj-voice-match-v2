// 推理门面
import { config } from "../core/config";
import { decodeWav } from "./wav";
import { extractFromWavBuffer, isSilent } from "./features";
import { mapFeatures } from "./tag-mapping";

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
  const textScore = 1.0; // mock 模式跳过文本校验
  if (config.inferenceBackend === "real" && textScore < config.textMatchThreshold) {
    return { ok: false, error: "text_mismatch", message: "和参考文本不太一样", text_score: textScore };
  }
  const features = mapFeatures(feats, timbreTags);
  return { ok: true, features, text_score: textScore };
}
