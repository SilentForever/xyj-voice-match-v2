"""应用入口。"""
from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from .core.config import settings
from .core.db import Tag, Voice, init_db, session_scope
from .core.seed_data import PRESET_TAGS, PRESET_VOICES
from .routes import admin, analyze, voices


def _seed_if_empty() -> None:
    with session_scope() as s:
        if not s.execute(select(Tag).limit(1)).scalar_one_or_none():
            for tag, cat in PRESET_TAGS:
                s.add(Tag(tag=tag, category=cat, usage_count=0))
        if not s.execute(select(Voice).limit(1)).scalar_one_or_none():
            for v in PRESET_VOICES:
                s.add(
                    Voice(
                        name_cn=v["name_cn"],
                        name_en=v["name_en"],
                        avatar_url=v.get("avatar_url"),
                        features=v["features"],
                    )
                )
            # usage_count
            for v in PRESET_VOICES:
                for f in v["features"]:
                    t = s.execute(select(Tag).where(Tag.tag == f)).scalar_one_or_none()
                    if t:
                        t.usage_count += 1


@asynccontextmanager
async def lifespan(app: FastAPI):
    os.makedirs(settings.audio_dir, exist_ok=True)
    init_db()
    _seed_if_empty()
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"ok": True, "backend": settings.inference_backend}


app.include_router(analyze.router, prefix="/api")
app.include_router(voices.router, prefix="/api")
app.include_router(admin.router, prefix="/api")
