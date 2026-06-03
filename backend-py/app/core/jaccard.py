"""Jaccard 相似系数 + 角色匹配。"""
from __future__ import annotations

from typing import List, Tuple


def jaccard(a: List[str], b: List[str]) -> Tuple[float, List[str], List[str]]:
    sa, sb = set(a), set(b)
    inter = sa & sb
    union = sa | sb
    if not union:
        return 0.0, [], list(union)
    return len(inter) / len(union), sorted(inter), sorted(union)


def match_all(my: List[str], voices: List[dict]) -> List[dict]:
    """voices: [{id, name_cn, name_en, features:list}, ...]
    返回按 jaccard 倒序的列表。
    """
    results: List[dict] = []
    for v in voices:
        score, inter, union = jaccard(my, v["features"])
        results.append(
            {
                "role_id": v["id"],
                "name_cn": v["name_cn"],
                "name_en": v["name_en"],
                "jaccard": round(score, 4),
                "intersection": inter,
                "union": union,
            }
        )
    results.sort(key=lambda r: r["jaccard"], reverse=True)
    return results
