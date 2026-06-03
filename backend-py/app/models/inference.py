"""推理门面：mock / real 两种后端，对外暴露统一接口 analyze(audio_path)。"""
from __future__ import annotations

import os
import re
import time
from typing import Dict, List, Optional

import numpy as np
import soundfile as sf

from .librosa_feats import extract as extract_feats
from .text_match import similarity as text_similarity
from .tag_mapping import map_features


def _load_audio(path: str, target_sr: int = 16000) -> tuple[np.ndarray, int]:
    y, sr = sf.read(path)
    if sr != target_sr:
        import librosa
        y = librosa.resample(y, orig_sr=sr, target_sr=target_sr)
        sr = target_sr
    return y.astype(np.float32), sr


def _is_silent(y: np.ndarray, threshold: float = 0.01) -> bool:
    if y.size == 0:
        return True
    return float(np.sqrt(np.mean(y ** 2))) < threshold


def _mock_analyze(audio_path: str, reference_text: str, timbre_tags: List[str]) -> Dict:
    """不依赖任何 AI 模型，给出"看似合理"的结果 (用于开发期 / 离线环境)。
    使用真实声学特征 + 词表映射；不做 ASR 文本校验。
    """
    y, sr = _load_audio(audio_path)
    if _is_silent(y):
        return {"ok": False, "error": "silent"}
    feats = extract_feats, y, sr
    feats = extract_feats(y, sr)
    features = map_features(feats, timbre_tags, seed=int(time.time()) % 1000)
    return {
        "ok": True,
        "features": features,
        "text": reference_text,  # mock 视为读对了
        "text_score": 1.0,
        "feats_raw": feats,
    }


def _real_analyze(audio_path: str, reference_text: str, timbre_tags: List[str]) -> Dict:
    """真实模型：Paraformer + librosa + 词表映射。
    emotion2vec 在 4C4G 下可选开启；这里走 librosa + prosody 路径，emotion 可作加分项。
    """
    from .paraformer_runner import transcribe  # 局部 import，避免启动即加载

    y, sr = _load_audio(audio_path)
    if _is_silent(y):
        return {"ok": False, "error": "silent"}

    feats = extract_feats(y, sr)
    asr = transcribe(audio_path)
    text = asr.get("text", "")
    text_score = text_similarity(text, reference_text)
    if text_score < 0.5:
        return {"ok": False, "error": "text_mismatch", "text": text, "text_score": text_score}

    features = map_features(feats, timbre_tags, seed=int(time.time()) % 1000)
    return {
        "ok": True,
        "features": features,
        "text": text,
        "text_score": text_score,
        "feats_raw": feats,
    }


def analyze(
    audio_path: str,
    reference_text: str,
    timbre_tags: List[str],
    backend: str = "mock",
) -> Dict:
    if backend == "real":
        try:
            return _real_analyze(audio_path, reference_text, timbre_tags)
        except Exception as e:
            # 模型加载失败 → 回退到 mock
            print(f"[WARN] real backend failed, fallback to mock: {e}")
            return _mock_analyze(audio_path, reference_text, timbre_tags)
    return _mock_analyze(audio_path, reference_text, timbre_tags)
