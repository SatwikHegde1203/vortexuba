from __future__ import annotations

import sys
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Allow both launch styles:
# 1) cd backend && uvicorn main:app --reload
# 2) project root && uvicorn backend.main:app --reload
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.api import router
from app.auth import initialize_auth_database
from app.service import InsiderThreatService

app = FastAPI(
    title="Insider Threat Detection API",
    description="FastAPI backend for UEBA analytics, anomaly detection, peer scoring, and simulation.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup() -> None:
    initialize_auth_database()
    app.state.service = InsiderThreatService()


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


app.include_router(router)
