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
from app.vortex_service import VortexUBAService

app = FastAPI(
    title="VortexUBA Insider Threat Detection API",
    description="Production-oriented FastAPI backend for VortexUBA UEBA analytics, JWT auth, simulation, and live SOC alerts.",
    version="2.0.0",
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
    app.state.vortex = VortexUBAService()


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "product": "VortexUBA"}


app.include_router(router)
