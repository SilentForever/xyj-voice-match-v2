"""Admin CRUD：Basic Auth。"""
from __future__ import annotations

import base64
import re
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.db import Submission, Tag, Voice, get_db

router = APIRouter(prefix="/admin")


def _check_basic(authorization: Optional[str]) -> None:
    if not authorization or not authorization.lower().startswith("basic "):
        raise HTTPException(status_code=401, detail="Unauthorized")
    try:
        decoded = base64.b64decode(authorization.split(" ", 1)[1]).decode("utf-8")
        user, pwd = decoded.split(":", 1)
    except Exception:
        raise HTTPException(status_code=401, detail="Unauthorized")
    if user != settings.admin_user or pwd != settings.admin_pass:
        raise HTTPException(status_code=401, detail="Unauthorized")


def auth_dep(authorization: Optional[str] = Header(None)):
    _check_basic(authorization)


# ---------- Schemas ----------
class VoiceIn(BaseModel):
    name_cn: str = Field(..., min_length=1, max_length=64)
    name_en: str = Field(..., min_length=1, max_length=64)
    avatar_url: Optional[str] = None
    features: List[str] = Field(..., min_length=6, max_length=6)


class TagIn(BaseModel):
    tag: str = Field(..., min_length=2, max_length=64)
    category: str = Field(..., pattern="^(loudness|pitch|timbre)$")


def _auto_infer_category(tag: str) -> str:
    if tag.startswith("响度"):
        return "loudness"
    if tag.startswith("音调"):
        return "pitch"
    return "timbre"


def _bump_tag_usage(db: Session, features: List[str], delta: int = 1) -> None:
    for f in features:
        t = db.execute(select(Tag).where(Tag.tag == f)).scalar_one_or_none()
        if t:
            t.usage_count = max(0, t.usage_count + delta)


# ---------- Voices ----------
@router.get("/voices")
def admin_list_voices(db: Session = Depends(get_db), _: None = Depends(auth_dep)):
    rows = db.execute(select(Voice).order_by(Voice.id)).scalars().all()
    return [
        {
            "id": v.id,
            "name_cn": v.name_cn,
            "name_en": v.name_en,
            "avatar_url": v.avatar_url,
            "features": v.features,
            "created_at": v.created_at,
        }
        for v in rows
    ]


@router.post("/voices")
def admin_create_voice(payload: VoiceIn, db: Session = Depends(get_db), _: None = Depends(auth_dep)):
    if db.execute(select(Voice).where(Voice.name_cn == payload.name_cn)).scalar_one_or_none():
        raise HTTPException(400, "name_cn 已存在")

    # 校验 features 是否都在词表
    tags = {t.tag: t for t in db.execute(select(Tag)).scalars().all()}
    missing = [f for f in payload.features if f not in tags]
    if missing:
        raise HTTPException(400, detail={"code": "missing_tags", "missing": missing})

    _bump_tag_usage(db, payload.features, +1)
    v = Voice(
        name_cn=payload.name_cn,
        name_en=payload.name_en,
        avatar_url=payload.avatar_url,
        features=payload.features,
    )
    db.add(v)
    db.commit()
    db.refresh(v)
    return {"id": v.id}


@router.put("/voices/{vid}")
def admin_update_voice(vid: int, payload: VoiceIn, db: Session = Depends(get_db), _: None = Depends(auth_dep)):
    v = db.get(Voice, vid)
    if not v:
        raise HTTPException(404, "voice not found")
    tags = {t.tag: t for t in db.execute(select(Tag)).scalars().all()}
    missing = [f for f in payload.features if f not in tags]
    if missing:
        raise HTTPException(400, detail={"code": "missing_tags", "missing": missing})

    # usage 计数调整
    _bump_tag_usage(db, v.features, -1)
    _bump_tag_usage(db, payload.features, +1)

    v.name_cn = payload.name_cn
    v.name_en = payload.name_en
    v.avatar_url = payload.avatar_url
    v.features = payload.features
    db.commit()
    return {"id": v.id}


@router.delete("/voices/{vid}")
def admin_delete_voice(vid: int, db: Session = Depends(get_db), _: None = Depends(auth_dep)):
    v = db.get(Voice, vid)
    if not v:
        raise HTTPException(404, "voice not found")
    _bump_tag_usage(db, v.features, -1)
    db.delete(v)
    db.commit()
    return {"ok": True}


# ---------- Tags ----------
@router.get("/tags")
def admin_list_tags(db: Session = Depends(get_db), _: None = Depends(auth_dep)):
    rows = db.execute(select(Tag).order_by(Tag.category, Tag.id)).scalars().all()
    return [
        {"id": t.id, "tag": t.tag, "category": t.category, "usage_count": t.usage_count}
        for t in rows
    ]


@router.post("/tags")
def admin_create_tag(payload: TagIn, db: Session = Depends(get_db), _: None = Depends(auth_dep)):
    category = payload.category or _auto_infer_category(payload.tag)
    if not re.match(r"^(音色|响度|音调)", payload.tag):
        raise HTTPException(400, "标签必须以 音色/响度/音调 开头")
    if db.execute(select(Tag).where(Tag.tag == payload.tag)).scalar_one_or_none():
        raise HTTPException(400, "tag 已存在")
    t = Tag(tag=payload.tag, category=category, usage_count=0)
    db.add(t)
    db.commit()
    db.refresh(t)
    return {"id": t.id, "tag": t.tag, "category": t.category}


# ---------- Submissions ----------
@router.get("/submissions")
def admin_list_submissions(db: Session = Depends(get_db), _: None = Depends(auth_dep)):
    rows = db.execute(select(Submission).order_by(Submission.id.desc())).scalars().all()
    return [
        {
            "id": s.id,
            "client_uuid": s.client_uuid,
            "features": s.features,
            "top_role": s.scores[0] if s.scores else None,
            "created_at": s.created_at,
        }
        for s in rows
    ]
