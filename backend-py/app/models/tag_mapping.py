"""将声学特征 + 词表 hard-mask 映射到 6 维特征列表。"""
from __future__ import annotations

import random
from typing import Dict, List

# 响度分档阈值 (rms)
LOUDNESS_BINS = [
    (0.08, "响度大"),
    (0.03, "响度中"),
    (0.0, "响度小"),
]

# 音调分档 (f0 Hz)
PITCH_BINS = [
    (260.0, "音调极高"),
    (200.0, "音调高"),
    (140.0, "音调中"),
    (0.0, "音调低"),
]


def map_loudness(rms: float) -> str:
    for thr, tag in LOUDNESS_BINS:
        if rms >= thr:
            return tag
    return "响度小"


def map_pitch(f0: float) -> str:
    if f0 <= 0:
        return "音调中"
    for thr, tag in PITCH_BINS:
        if f0 >= thr:
            return tag
    return "音调低"


# 音色标签到特征向量的"代表方向" (经验值，便于 top-4 排序)
TIMBRE_BIAS = {
    "音色尖锐": ("zcr", 0.15),
    "音色明亮": ("centroid", 2500),
    "音色清脆": ("zcr", 0.08),
    "音色穿透力强": ("centroid", 3000),
    "音色柔和": ("zcr", 0.02),
    "音色圆润": ("centroid", 1500),
    "音色沉稳": ("centroid", 1100),
    "音色字正腔圆": ("zcr", 0.04),
    "音色低沉": ("centroid", 700),
    "音色浑厚": ("centroid", 900),
    "音色略带鼻音": ("mfcc2", 5.0),
    "音色厚重": ("centroid", 950),
    "音色质感沉稳": ("centroid", 1050),
    "音色威严": ("centroid", 1300),
    "音色庄重": ("centroid", 1250),
    "音色平稳": ("zcr", 0.03),
    "音色略带官腔": ("mfcc2", 2.0),
    "音色端庄": ("centroid", 1400),
    "音色空灵": ("centroid", 2300),
    "音色舒缓平和": ("zcr", 0.025),
    "音色稚嫩": ("centroid", 2700),
}


def _score_tag(tag: str, feats: dict) -> float:
    """越接近代表方向分越高。返回 0..1 概率。"""
    direction = TIMBRE_BIAS.get(tag)
    if not direction:
        return 0.0
    key, target = direction
    if key == "zcr":
        val = feats.get("zcr", 0.0)
    elif key == "centroid":
        val = feats.get("spectral_centroid", 0.0)
    elif key == "mfcc2":
        val = abs(feats.get("mfcc", [0.0] * 13)[1] if feats.get("mfcc") else 0.0)
    else:
        return 0.0
    # 距离越近分越高 (线性衰减)
    dist = abs(val - target) / (target + 1e-3)
    score = max(0.0, 1.0 - dist)
    return score


def map_features(feats: dict, timbre_tags: List[str], seed: int | None = None) -> List[str]:
    """输出 6 维特征。timbre_tags: 词表里所有 timbre 标签。"""
    loud = map_loudness(feats.get("rms", 0.0))
    pitch = map_pitch(feats.get("f0_mean", 0.0))
    scored = [(t, _score_tag(t, feats)) for t in timbre_tags]
    # 排除响度/音调标签
    scored = [(t, s) for t, s in scored if not t.startswith("响度") and not t.startswith("音调")]
    scored.sort(key=lambda x: x[1], reverse=True)
    top = [t for t, _ in scored[:4]]
    # 兜底：如果 score 全 0，随机抽 4 个
    if not top or all(s < 1e-3 for _, s in scored[:4]):
        rng = random.Random(seed)
        pool = [t for t, _ in scored]
        rng.shuffle(pool)
        top = pool[:4]
    return [loud, pitch] + top
