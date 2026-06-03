"""Paraformer 推理 (FunASR)，按需懒加载。"""
from __future__ import annotations

import os
from typing import Dict

_MODEL = None


def _get_model():
    global _MODEL
    if _MODEL is not None:
        return _MODEL
    from funasr import AutoModel  # type: ignore

    _MODEL = AutoModel(
        model="paraformer-zh",
        vad_model="fsmn-vad",
        spk_model="cam++",
        punc_model="ct-punc",
    )
    return _MODEL


def transcribe(audio_path: str) -> Dict:
    m = _get_model()
    res = m.generate(input=audio_path, batch_size_s=30)
    if not res:
        return {"text": ""}
    item = res[0]
    text = item.get("text", "") if isinstance(item, dict) else ""
    return {"text": text}
