"""词表 + 7 个预置角色。"""
from __future__ import annotations

from typing import List

# (tag, category)
PRESET_TAGS: List[tuple[str, str]] = [
    # 响度
    ("响度大", "loudness"),
    ("响度中", "loudness"),
    ("响度小", "loudness"),
    # 音调
    ("音调高", "pitch"),
    ("音调中", "pitch"),
    ("音调低", "pitch"),
    ("音调极高", "pitch"),
    # 音色
    ("音色尖锐", "timbre"),
    ("音色明亮", "timbre"),
    ("音色清脆", "timbre"),
    ("音色穿透力强", "timbre"),
    ("音色柔和", "timbre"),
    ("音色圆润", "timbre"),
    ("音色沉稳", "timbre"),
    ("音色字正腔圆", "timbre"),
    ("音色低沉", "timbre"),
    ("音色浑厚", "timbre"),
    ("音色略带鼻音", "timbre"),
    ("音色厚重", "timbre"),
    ("音色质感沉稳", "timbre"),
    ("音色威严", "timbre"),
    ("音色庄重", "timbre"),
    ("音色平稳", "timbre"),
    ("音色略带官腔", "timbre"),
    ("音色端庄", "timbre"),
    ("音色空灵", "timbre"),
    ("音色舒缓平和", "timbre"),
    ("音色稚嫩", "timbre"),
]

PRESET_VOICES: List[dict] = [
    {
        "name_cn": "孙悟空",
        "name_en": "Wukong",
        "avatar_url": None,
        "features": ["响度大", "音调高", "音色尖锐", "音色明亮", "音色清脆", "音色穿透力强"],
    },
    {
        "name_cn": "唐僧",
        "name_en": "Tangseng",
        "avatar_url": None,
        "features": ["响度小", "音调中", "音色柔和", "音色圆润", "音色沉稳", "音色字正腔圆"],
    },
    {
        "name_cn": "猪八戒",
        "name_en": "Bajie",
        "avatar_url": None,
        "features": ["响度中", "音调低", "音色低沉", "音色圆润", "音色浑厚", "音色略带鼻音"],
    },
    {
        "name_cn": "沙僧",
        "name_en": "Shaseng",
        "avatar_url": None,
        "features": ["响度中", "音调低", "音色低沉", "音色柔和", "音色厚重", "音色质感沉稳"],
    },
    {
        "name_cn": "玉皇大帝",
        "name_en": "Yuhuangdadi",
        "avatar_url": None,
        "features": ["响度中", "音调中", "音色威严", "音色庄重", "音色平稳", "音色略带官腔"],
    },
    {
        "name_cn": "观音",
        "name_en": "Guanyin",
        "avatar_url": None,
        "features": ["响度中", "音调中", "音色柔和", "音色端庄", "音色空灵", "音色舒缓平和"],
    },
    {
        "name_cn": "哪吒",
        "name_en": "Nezha",
        "avatar_url": None,
        "features": ["响度大", "音调极高", "音色稚嫩", "音色尖锐", "音色清脆", "音色穿透力强"],
    },
]


REFERENCE_TEXT = "春日的风拂过山岗，桃花瓣轻轻落在溪水里，远处传来几声鸟鸣。"
