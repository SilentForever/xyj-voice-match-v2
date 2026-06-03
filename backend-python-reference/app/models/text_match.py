"""文本校验：与参考文本的字级匹配率。"""
from __future__ import annotations

import re
from difflib import SequenceMatcher


def _normalize(s: str) -> str:
    s = re.sub(r"[，。！？、,!?\.\s]+", "", s)
    return s


def similarity(a: str, b: str) -> float:
    a2, b2 = _normalize(a), _normalize(b)
    if not a2 and not b2:
        return 1.0
    if not a2 or not b2:
        return 0.0
    return SequenceMatcher(None, a2, b2).ratio()
