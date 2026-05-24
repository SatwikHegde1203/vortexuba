from __future__ import annotations

from datetime import datetime

import asyncio

from fastapi import APIRouter, Depends, HTTPException, Query, Request, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.auth import (
    authenticate_user,
    create_access_token,
    create_captcha_challenge,
    get_current_user,
    require_any_role,
    require_role,
    verify_captcha,
)
from app.database import get_db
from app.models import User
from app.schemas import (
    AnomaliesResponse,
    AuthUser,
    CaptchaResponse,
    LoginRequest,
    LoginResponse,
    RiskSummaryResponse,
    ReportsResponse,
    SimulateAttackRequest,
    SimulateAttackResponse,
    SystemStatusResponse,
    UserDetailResponse,
    UserSummary,
    UsersResponse,
)

router = APIRouter(prefix="", tags=["ueba"])


def _service(request: Request):
    return request.app.state.service


def _vortex(request: Request):
    return request.app.state.vortex


def _to_user_summary(record: dict) -> UserSummary:
    last_seen = record.get("last_seen")
    if not isinstance(last_seen, datetime):
        last_seen = datetime.fromisoformat(str(last_seen))

    return UserSummary(
        user_id=str(record["user_id"]),
        full_name=str(record["full_name"]),
        role=str(record["role"]),
        department=str(record["department"]),
        risk_score=float(record["risk_score"]),
        risk_level=str(record["risk_level"]),
        anomaly_score=float(record["anomaly_score"]),
        peer_score=float(record["peer_score"]),
        login_deviation=float(record.get("login_deviation", 0.0)),
        data_deviation=float(record.get("data_deviation", 0.0)),
        file_sensitivity=int(record.get("file_sensitivity", 1)),
        suspicious_actions=[str(x) for x in record.get("suspicious_actions", [])],
        explanation=str(record.get("explanation", "")),
        last_seen=last_seen,
    )


@router.get("/auth/captcha", response_model=CaptchaResponse)
def get_login_captcha() -> CaptchaResponse:
    return CaptchaResponse(**create_captcha_challenge())


@router.post("/auth/login", response_model=LoginResponse)
@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)) -> LoginResponse:
    email = payload.email.strip().lower()
    client_ip = request.client.host if request.client else "unknown"
    if not verify_captcha(payload.captcha_token, payload.captcha_answer):
        raise HTTPException(status_code=400, detail="Invalid or expired captcha")

    user = authenticate_user(db=db, email=email, password=payload.password, client_key=client_ip)
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token, expires_in = create_access_token(user)

    return LoginResponse(
        access_token=token,
        role=user.role,
        user_id=user.id,
        email=user.email,
        expires_in=expires_in,
    )


@router.get("/auth/me", response_model=AuthUser)
def get_authenticated_user(current_user: User = Depends(get_current_user)) -> AuthUser:
    created_at = current_user.created_at
    if not isinstance(created_at, datetime):
        created_at = datetime.fromisoformat(str(created_at))
    return AuthUser(
        id=current_user.id,
        email=current_user.email,
        role=current_user.role,
        created_at=created_at,
    )


@router.get("/users", response_model=UsersResponse)
def get_users(
    request: Request,
    search: str | None = Query(default=None),
    risk_level: str | None = Query(default=None),
    department: str | None = Query(default=None),
    limit: int = Query(default=120, ge=1, le=500),
    current_user: User = Depends(require_role("admin")),
) -> UsersResponse:
    records = _service(request).get_users(search=search, risk_level_filter=risk_level, department=department, limit=limit)
    items = [_to_user_summary(r) for r in records]
    return UsersResponse(count=len(items), items=items)


@router.get("/risk-summary", response_model=RiskSummaryResponse)
def get_risk_summary(
    request: Request,
    current_user: User = Depends(require_any_role(["admin", "analyst"])),
) -> RiskSummaryResponse:
    return RiskSummaryResponse(**_service(request).get_risk_summary())


@router.get("/anomalies", response_model=AnomaliesResponse)
def get_anomalies(
    request: Request,
    limit: int = Query(default=120, ge=1, le=500),
    current_user: User = Depends(require_any_role(["admin", "analyst"])),
) -> AnomaliesResponse:
    items = _service(request).get_anomalies(limit=limit)
    return AnomaliesResponse(count=len(items), items=items)


@router.get("/user/{user_id}", response_model=UserDetailResponse)
def get_user(
    user_id: str,
    request: Request,
    current_user: User = Depends(require_any_role(["admin", "analyst"])),
) -> UserDetailResponse:
    payload = _service(request).get_user(user_id)
    if payload is None:
        raise HTTPException(status_code=404, detail="User not found")

    return UserDetailResponse(
        user=_to_user_summary(payload["user"]),
        risk_timeline=payload["risk_timeline"],
        attack_timeline=payload["attack_timeline"],
        recent_events=payload["recent_events"],
    )


@router.get("/system-status", response_model=SystemStatusResponse)
def get_system_status(
    request: Request,
    current_user: User = Depends(require_role("admin")),
) -> SystemStatusResponse:
    return SystemStatusResponse(**_service(request).get_system_status())


@router.get("/reports", response_model=ReportsResponse)
def get_reports(
    request: Request,
    limit: int = Query(default=120, ge=1, le=500),
    current_user: User = Depends(require_role("admin")),
) -> ReportsResponse:
    return ReportsResponse(**_service(request).get_reports(limit=limit))


@router.post("/simulate-attack", response_model=SimulateAttackResponse)
def simulate_attack(
    payload: SimulateAttackRequest,
    request: Request,
    current_user: User = Depends(require_role("admin")),
) -> SimulateAttackResponse:
    result = _service(request).simulate_attack(payload.user_id)
    return SimulateAttackResponse(**result)


@router.get("/vortex/dashboard")
def vortex_dashboard(
    request: Request,
    current_user: User = Depends(require_any_role(["admin", "analyst", "user"])),
) -> dict:
    return _vortex(request).dashboard()


@router.get("/vortex/users/{user_id}")
def vortex_user_detail(
    user_id: str,
    request: Request,
    current_user: User = Depends(require_any_role(["admin", "analyst", "user"])),
) -> dict:
    detail = _vortex(request).user_detail(user_id)
    if detail is None:
        raise HTTPException(status_code=404, detail="User not found")
    return detail


@router.get("/vortex/analytics")
def vortex_analytics(
    request: Request,
    current_user: User = Depends(require_any_role(["admin", "analyst"])),
) -> dict:
    return _vortex(request).analytics()


@router.post("/vortex/simulate")
def vortex_simulate(
    payload: dict,
    request: Request,
    current_user: User = Depends(require_role("admin")),
) -> dict:
    return _vortex(request).simulate(
        user_id=payload.get("user_id"),
        attack_type=payload.get("attack_type"),
    )


@router.post("/vortex/alerts/{alert_id}/convert")
def vortex_convert_alert_to_incident(
    alert_id: str,
    request: Request,
    current_user: User = Depends(require_role("admin")),
) -> dict:
    result = _vortex(request).convert_alert_to_incident(alert_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Alert not found")
    return result


@router.patch("/vortex/incidents/{incident_id}/status")
def vortex_update_incident_status(
    incident_id: str,
    payload: dict,
    request: Request,
    current_user: User = Depends(require_role("admin")),
) -> dict:
    try:
        incident = _vortex(request).update_incident_status(
            incident_id=incident_id,
            status=str(payload.get("status", "")),
            notes=payload.get("notes"),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    return incident


@router.websocket("/ws/alerts")
async def vortex_alerts_socket(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        while True:
            dashboard = websocket.app.state.vortex.dashboard()
            await websocket.send_json({"type": "alerts", "items": dashboard["alerts"][:5]})
            await asyncio.sleep(5)
    except WebSocketDisconnect:
        return
