from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str
    password: str = Field(min_length=8, max_length=128)
    captcha_token: str = Field(min_length=16, max_length=128)
    captcha_answer: str = Field(min_length=1, max_length=12)


class CaptchaResponse(BaseModel):
    captcha_token: str
    challenge: str
    expires_in: int


class AuthUser(BaseModel):
    id: int
    email: str
    role: str
    created_at: datetime


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: int
    email: str
    expires_in: int


class SystemStatusResponse(BaseModel):
    service_status: str
    generated_at: str
    db_path: str
    total_users: int
    event_count: int
    high_risk_users: int
    model_ready: bool


class ReportsResponse(BaseModel):
    generated_at: str
    metrics: dict
    top_users: list[dict]
    recent_anomalies: list[dict]
    attack_chain_events: list[dict]


class UserSummary(BaseModel):
    user_id: str
    full_name: str
    role: str
    department: str
    risk_score: float
    risk_level: str
    anomaly_score: float
    peer_score: float
    login_deviation: float
    data_deviation: float
    file_sensitivity: int
    suspicious_actions: list[str]
    explanation: str
    last_seen: datetime


class UsersResponse(BaseModel):
    count: int
    items: list[UserSummary]


class RiskSummaryResponse(BaseModel):
    metrics: dict
    histogram: list[dict]
    department_heatmap: list[dict]
    anomaly_trend: list[dict]
    peer_clusters: list[dict]
    relationship_graph: dict


class AnomalyItem(BaseModel):
    timestamp: datetime
    user_id: str
    event_type: str
    risk_score: float
    risk_level: str
    anomaly_score: float
    peer_score: float
    login_deviation: float
    data_deviation: float
    file_sensitivity: int
    explanation: str


class AnomaliesResponse(BaseModel):
    count: int
    items: list[AnomalyItem]


class UserDetailResponse(BaseModel):
    user: UserSummary
    risk_timeline: list[dict]
    attack_timeline: list[dict]
    recent_events: list[dict]


class SimulateAttackRequest(BaseModel):
    user_id: str | None = Field(default=None)


class SimulateAttackResponse(BaseModel):
    user_id: str
    steps: list[dict]
    final_risk_score: float
    final_risk_level: str
    message: str
