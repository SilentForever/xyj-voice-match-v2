"""录音 → 推理 → 匹配。"""
from __future__ import annotations

import os
import tempfile
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Header, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.db import Submission, Voice, get_db
from ..core.jaccard import match_all
from ..core.limiter import limiter
from ..core.seed_data import REFERENCE_TEXT
from ..models.inference import analyze

router = APIRouter()


@router.get("/reference-text")
def reference_text() -> dict:
    return {"text": REFERENCE_TEXT}


@router.post("/analyze")
async def analyze_audio(
    audio: UploadFile = File(...),
    x_client_id: Optional[str] = Header(None, alias="X-Client-Id"),
    db: Session = Depends(get_db),
):
    if not x_client_id:
        raise HTTPException(status_code=400, detail={"code": "no_client_id", "message": "缺少 X-Client-Id"})

    if not limiter.allow(x_client_id):
        raise HTTPException(status_code=429, detail={"code": "rate_limited", "message": "60s 内已提交过，请稍候再试"})

    # 落盘到临时文件
    suffix = os.path.splitext(audio.filename or "")[1] or ".webm"
    fname = f"{uuid.uuid4().hex}{suffix}"
    audio_path = os.path.join(settings.audio_dir, fname)
    os.makedirs(settings.audio_dir, exist_ok=True)
    contents = await audio.read()
    if len(contents) > 8 * 1024 * 1024:  # 8 MB 硬限
        raise HTTPException(status_code=413, detail={"code": "too_large", "message": "音频过大 (>8MB)"})
    with open(audio_path, "wb") as f:
        f.write(contents)

    # 读词表
    from ..core.db import Tag
    tags = db.execute(select(Tag)).scalars().all()
    timbre_tags = [t.tag for t in tags if t.category == "timbre"]

    # 推理
    result = analyze(
        audio_path=audio_path,
        reference_text=REFERENCE_TEXT,
        timbre_tags=timbre_tags,
        backend=settings.inference_backend,
    )

    if not result.get("ok"):
        code = result.get("error", "internal")
        status = 400 if code in ("silent", "text_mismatch") else 500
        # silent/text_mismatch 时删除音频
        try:
            os.remove(audio_path)
        except OSError:
            pass
        raise HTTPException(status_code=status, detail={"code": code, "message": code})

    features = result["features"]

    # 角色匹配
    voices = db.execute(select(Voice)).scalars().all()
    voice_dicts = [
        {"id": v.id, "name_cn": v.name_cn, "name_en": v.name_en, "features": v.features}
        for v in voices
    ]
    scores = match_all(features, voice_dicts)

    # upsert submission
    existing = db.execute(select(Submission).where(Submission.client_uuid == x_client_id)).scalar_one_or_none()
    if existing:
        existing.audio_path = audio_path
        existing.features = features
        existing.scores = scores
    else:
        db.add(
            Submission(
                client_uuid=x_client_id,
                audio_path=audio_path,
                features=features,
                scores=scores,
            )
        )
    db.commit()

    return {
        "features": features,
        "scores": scores,
        "text_score": result.get("text_score"),
    }
