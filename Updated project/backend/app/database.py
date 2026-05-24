from __future__ import annotations

import time
from pathlib import Path

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from app.config import DB_PATH

SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def _migrate_legacy_users_table(db_path: Path) -> None:
    # Prior versions used a "users" analytics table. Move it aside if schema conflicts.
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return

    cols = {col["name"] for col in inspector.get_columns("users")}
    expected = {"id", "email", "password_hash", "role", "created_at"}
    if expected.issubset(cols):
        with engine.begin() as conn:
            ddl = conn.execute(text("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'")).scalar() or ""
        if "role IN ('admin', 'analyst')" not in ddl:
            return

    legacy_name = f"analytics_users_legacy_{int(time.time())}"
    with engine.begin() as conn:
        conn.execute(text(f'ALTER TABLE users RENAME TO "{legacy_name}"'))


def initialize_database() -> None:
    db_path = Path(DB_PATH)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    _migrate_legacy_users_table(db_path)
    Base.metadata.create_all(bind=engine)


def get_db():
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()
