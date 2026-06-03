"""公开 API：角色 / 词表查询。"""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.db import Tag, Voice, get_db

router = APIRouter()


@router.get("/voices")
def list_voices(db: Session = Depends(get_db)):
    rows = db.execute(select(Voice).order_by(Voice.id)).scalars().all()
    return [
        {
            "id": v.id,
            "name_cn": v.name_cn,
            "name_en": v.name_en,
            "avatar_url": v.avatar_url,
            "features": v.features,
        }
        for v in rows
    ]


@router.get("/tags")
def list_tags(db: Session = Depends(get_db)):
    rows = db.execute(select(Tag).order_by(Tag.category, Tag.id)).scalars().all()
    return [
        {"id": t.id, "tag": t.tag, "category": t.category, "usage_count": t.usage_count}
        for t in rows
    ]
