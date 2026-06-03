"""SQLite + SQLAlchemy 2.0 极简 ORM。"""
from __future__ import annotations

import json
import os
from contextlib import contextmanager
from datetime import datetime
from typing import Generator, List, Optional

from sqlalchemy import (
    JSON,
    Integer,
    String,
    Text,
    UniqueConstraint,
    create_engine,
    select,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

from .config import settings


def _ensure_dir(path: str) -> None:
    d = os.path.dirname(path)
    if d and not os.path.exists(d):
        os.makedirs(d, exist_ok=True)


_ensure_dir(settings.db_path)
_ensure_dir(settings.audio_dir + "/")  # 触发目录创建

DB_URL = f"sqlite:///{settings.db_path}"
engine = create_engine(DB_URL, connect_args={"check_same_thread": False}, echo=False)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


class Tag(Base):
    __tablename__ = "tags"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tag: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    category: Mapped[str] = mapped_column(String(32))  # loudness | pitch | timbre
    usage_count: Mapped[int] = mapped_column(Integer, default=0)


class Voice(Base):
    __tablename__ = "voices"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name_cn: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    name_en: Mapped[str] = mapped_column(String(64), unique=True)
    avatar_url: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    features: Mapped[list] = mapped_column(JSON)  # 6 元素 list[str]
    created_at: Mapped[str] = mapped_column(String(32), default=lambda: datetime.utcnow().isoformat())


class Submission(Base):
    __tablename__ = "submissions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    client_uuid: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    audio_path: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    features: Mapped[list] = mapped_column(JSON)
    scores: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[str] = mapped_column(String(32), default=lambda: datetime.utcnow().isoformat())


def init_db() -> None:
    Base.metadata.create_all(engine)


@contextmanager
def session_scope() -> Generator[Session, None, None]:
    s = SessionLocal()
    try:
        yield s
        s.commit()
    except Exception:
        s.rollback()
        raise
    finally:
        s.close()


def get_db() -> Generator[Session, None, None]:
    s = SessionLocal()
    try:
        yield s
    finally:
        s.close()
