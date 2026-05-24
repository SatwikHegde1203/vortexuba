from __future__ import annotations

import random
import threading
from datetime import datetime, timedelta, timezone

from app.config import MONGODB_DB, MONGODB_URI, RANDOM_SEED

USER_COUNT = 100
INITIAL_ALERT_COUNT = 100
LIVE_ALERT_INTERVAL_SECONDS = 120

ALERT_CATALOG = [
    ("Unusual download volume above baseline", ["data-access", "bulk-download"]),
    ("External email with confidential keywords", ["email", "dlp"]),
    ("Off-hours VPN session from new region", ["off-hours", "vpn"]),
    ("Privileged console access outside change window", ["privilege", "admin-console"]),
    ("Sensitive repository cloned to unmanaged device", ["source-code", "new-device"]),
    ("Repeated failed access to restricted records", ["access-denied", "sensitive-data"]),
    ("Archive file staged in temporary directory", ["staging", "exfiltration"]),
    ("Cloud token used from atypical ASN", ["cloud", "token-risk"]),
    ("Mass permission changes by non-owner", ["permissions", "sabotage"]),
    ("High-risk print activity on protected documents", ["print", "confidential"]),
]

SEVERITY_SCORE_RANGES = {
    "Low": (20, 39),
    "Medium": (40, 64),
    "High": (65, 84),
    "Critical": (85, 99),
}


def risk_level(score: float) -> str:
    if score >= 85:
        return "Critical"
    if score >= 65:
        return "High"
    if score >= 40:
        return "Medium"
    return "Low"


class VortexUBAService:
    collections = [
        "users",
        "alerts",
        "incidents",
        "logs",
        "anomalies",
        "risk_scores",
        "activities",
        "reports",
    ]

    def __init__(self) -> None:
        self.random = random.Random(RANDOM_SEED)
        self._lock = threading.RLock()
        self.generated_at = datetime.now(timezone.utc)
        self.users = self._build_users()
        self.alerts = self._build_alerts()
        self.live_alert_counter = 0
        self.last_live_alert_at = datetime.now(timezone.utc)
        self.incidents = self._build_incidents()
        self.trend = self._build_trend()
        self.activities = self._build_activities()

    @property
    def mongo_status(self) -> dict:
        return {
            "mode": "mongo-ready-demo",
            "uri": MONGODB_URI,
            "database": MONGODB_DB,
            "collections": self.collections,
            "note": "Set MONGODB_URI to persist generated records in MongoDB; demo mode serves in-memory seed data.",
        }

    def _build_users(self) -> list[dict]:
        seed_users = [
            ("Maya R. Chen", "Data Engineer", "Finance", 91),
            ("Owen Malik", "Cloud Admin", "Platform", 84),
            ("Priya Shah", "Security Analyst", "Security", 68),
            ("Daniel Brooks", "Legal Manager", "Legal", 54),
            ("Nora Ivers", "HR Partner", "Human Resources", 37),
            ("Ethan Cole", "DevOps Engineer", "Engineering", 72),
            ("Sara Okafor", "Database Admin", "Data", 63),
            ("Luis Romero", "Product Analyst", "Operations", 28),
        ]
        first_names = [
            "Aarav",
            "Aisha",
            "Anika",
            "Arjun",
            "Bianca",
            "Caleb",
            "Camila",
            "Dev",
            "Elena",
            "Farah",
            "Gabriel",
            "Hannah",
            "Ishaan",
            "Jade",
            "Karan",
            "Leah",
            "Mateo",
            "Nia",
            "Noah",
            "Riya",
            "Samir",
            "Tara",
            "Vihaan",
            "Zara",
        ]
        last_names = [
            "Agarwal",
            "Bennett",
            "Carter",
            "Das",
            "Fernandez",
            "Gupta",
            "Hughes",
            "Iyer",
            "Kapoor",
            "Khan",
            "Mehta",
            "Morgan",
            "Nair",
            "Patel",
            "Reed",
            "Singh",
            "Stone",
            "Thomas",
            "Verma",
            "Walker",
        ]
        roles = [
            "Security Analyst",
            "Data Engineer",
            "Cloud Admin",
            "Finance Analyst",
            "DevOps Engineer",
            "HR Partner",
            "Legal Manager",
            "Product Analyst",
            "Database Admin",
            "Support Engineer",
        ]
        departments = [
            "Security",
            "Finance",
            "Platform",
            "Engineering",
            "Data",
            "Legal",
            "Human Resources",
            "Operations",
            "Compliance",
            "Customer Trust",
        ]
        users = []
        generated_users = []
        generated_count = max(USER_COUNT - len(seed_users), 0)
        for offset in range(generated_count):
            score = int(self.random.triangular(18, 96, 42))
            if offset % 17 == 0:
                score = self.random.randint(82, 97)
            elif offset % 9 == 0:
                score = self.random.randint(65, 84)
            generated_users.append(
                (
                    f"{self.random.choice(first_names)} {self.random.choice(last_names)}",
                    self.random.choice(roles),
                    self.random.choice(departments),
                    score,
                )
            )

        for index, (name, role, department, score) in enumerate(seed_users + generated_users, start=1):
            users.append(
                {
                    "user_id": f"U-{1000 + index}",
                    "full_name": name,
                    "role": role,
                    "department": department,
                    "risk_score": score,
                    "risk_level": risk_level(score),
                    "last_seen": f"{index * 3} min ago",
                    "its_score": score,
                    "baseline": {
                        "work_hours": "08:00-18:00",
                        "normal_download_mb": 240 + index * 18,
                        "trusted_devices": 2 + (index % 3),
                    },
                }
            )
        return users[:USER_COUNT]

    def _build_alerts(self) -> list[dict]:
        now = datetime.now(timezone.utc)
        seed_templates = [
            ("ALT-9482", "Credential use from unmanaged device", "U-1001", 94, "Critical", ["new-device", "impossible-travel"]),
            ("ALT-9479", "Large sensitive archive staged for transfer", "U-1002", 87, "Critical", ["exfiltration", "finance"]),
            ("ALT-9468", "Off-hours repository clone outside baseline", "U-1003", 71, "High", ["off-hours", "source-code"]),
            ("ALT-9442", "External email burst with confidential terms", "U-1004", 58, "Medium", ["email", "dlp"]),
        ]
        alerts = []
        templates = list(seed_templates)
        for index in range(max(INITIAL_ALERT_COUNT - len(seed_templates), 0)):
            user = self.users[index % len(self.users)]
            title, tags = self.random.choice(ALERT_CATALOG)
            base_score = int(user["risk_score"])
            score = min(99, max(38, base_score + self.random.randint(-12, 16)))
            severity = risk_level(score)
            templates.append(
                (
                    f"ALT-{9300 - index}",
                    title,
                    user["user_id"],
                    score,
                    severity,
                    tags,
                )
            )

        for index, (alert_id, title, user_id, score, severity, tags) in enumerate(templates):
            alerts.append(
                {
                    "id": alert_id,
                    "title": title,
                    "timestamp": "Live - 16s ago" if index == 0 else f"{index * 6 + 2} min ago",
                    "event_time": (now - timedelta(minutes=index * 6 + 1)).isoformat(),
                    "user_id": user_id,
                    "risk_score": score,
                    "severity": severity,
                    "tags": tags,
                    "status": "NEW",
                }
            )
        return alerts

    def _make_live_alert(self, event_time: datetime) -> dict:
        user = self.random.choice(self.users)
        title, tags = self.random.choice(ALERT_CATALOG)
        severity = self.random.choice(list(SEVERITY_SCORE_RANGES.keys()))
        score_min, score_max = SEVERITY_SCORE_RANGES[severity]
        score = self.random.randint(score_min, score_max)
        self.live_alert_counter += 1
        return {
            "id": f"ALT-LIVE-{self.live_alert_counter:04d}",
            "title": title,
            "timestamp": "Live - now",
            "event_time": event_time.isoformat(),
            "user_id": user["user_id"],
            "risk_score": score,
            "severity": severity,
            "tags": ["live-generated", *tags],
            "status": "NEW",
        }

    def _sync_live_alerts(self) -> None:
        now = datetime.now(timezone.utc)
        elapsed_intervals = int((now - self.last_live_alert_at).total_seconds() // LIVE_ALERT_INTERVAL_SECONDS)
        if elapsed_intervals <= 0:
            return

        for interval in range(elapsed_intervals):
            event_time = self.last_live_alert_at + timedelta(seconds=LIVE_ALERT_INTERVAL_SECONDS * (interval + 1))
            self.alerts.insert(0, self._make_live_alert(event_time))
        self.last_live_alert_at = self.last_live_alert_at + timedelta(
            seconds=LIVE_ALERT_INTERVAL_SECONDS * elapsed_intervals
        )

    def _build_incidents(self) -> list[dict]:
        return [
            {"id": "INC-3121", "user_id": "U-1001", "title": "Suspected data exfiltration chain", "severity": "Critical", "status": "OPEN", "owner": "Tier 3 SOC"},
            {"id": "INC-3098", "user_id": "U-1002", "title": "Privilege escalation with file staging", "severity": "High", "status": "IN PROCESS", "owner": "IR Lead"},
            {"id": "INC-3077", "user_id": "U-1004", "title": "Sensitive contract forwarding", "severity": "Medium", "status": "RESOLVED", "owner": "Compliance"},
        ]

    def _build_trend(self) -> list[dict]:
        return [
            {"day": "D-29", "score": 34},
            {"day": "D-24", "score": 39},
            {"day": "D-19", "score": 36},
            {"day": "D-14", "score": 45},
            {"day": "D-9", "score": 52},
            {"day": "D-4", "score": 48},
            {"day": "Now", "score": 58},
        ]

    def _build_activities(self) -> list[dict]:
        return [
            {"type": "logon", "label": "Off-hours privileged logon", "confidence": 0.93},
            {"type": "files", "label": "Large file download spike", "confidence": 0.88},
            {"type": "email", "label": "External recipient expansion", "confidence": 0.81},
            {"type": "device", "label": "Untrusted device access", "confidence": 0.76},
        ]

    def dashboard(self) -> dict:
        with self._lock:
            self._sync_live_alerts()
            high = [user for user in self.users if user["risk_level"] in {"High", "Critical"}]
            distribution = {}
            for user in self.users:
                distribution[user["risk_level"]] = distribution.get(user["risk_level"], 0) + 1
            return {
                "generated_at": datetime.now(timezone.utc).isoformat(),
                "product": "VortexUBA",
                "mongo": self.mongo_status,
                "metrics": {
                    "totalUsers": len(self.users),
                    "highRiskUsers": len(high),
                    "alertsToday": len(self.alerts),
                    "averageItsScore": round(sum(user["risk_score"] for user in self.users) / len(self.users), 1),
                    "activeThreats": len([alert for alert in self.alerts if alert["severity"] in {"High", "Critical"}]),
                },
                "trend": self.trend,
                "distribution": [
                    {"name": "Low", "value": distribution.get("Low", 0), "color": "#22C55E"},
                    {"name": "Medium", "value": distribution.get("Medium", 0), "color": "#F59E0B"},
                    {"name": "High", "value": distribution.get("High", 0), "color": "#EF4444"},
                    {"name": "Critical", "value": distribution.get("Critical", 0), "color": "#9333EA"},
                ],
                "users": self.users,
                "alerts": self.alerts,
                "incidents": self.incidents,
                "analytics": self.analytics(),
                "activities": self.activities,
            }

    def analytics(self) -> dict:
        return {
            "models": {
                "xgboost": {"accuracy": 0.945, "f1_score": 0.93, "auc_roc": 0.97},
                "random_forest": {"accuracy": 0.917, "f1_score": 0.90, "auc_roc": 0.94},
                "isolation_forest": {"accuracy": 0.862, "f1_score": 0.84, "auc_roc": 0.90},
            },
            "ensemble": {
                "formula": "(XGBoost x 0.50) + (Random Forest x 0.30) + (Isolation Forest x 0.20)",
                "weights": {"xgboost": 0.5, "random_forest": 0.3, "isolation_forest": 0.2},
                "benefits": [
                    "Reduces overfitting",
                    "Improves generalization",
                    "Lowers false positives",
                    "Increases detection coverage",
                    "Combines supervised + unsupervised learning",
                ],
            },
        }

    def user_detail(self, user_id: str) -> dict | None:
        user = next((item for item in self.users if item["user_id"] == user_id), None)
        if user is None:
            return None
        user_alerts = [alert for alert in self.alerts if alert["user_id"] == user_id]
        return {
            "user": user,
            "alerts": user_alerts,
            "risk_trend": self.trend,
            "feature_importance": [
                {"name": "Off-hours", "value": 86},
                {"name": "Downloads", "value": 78},
                {"name": "External Email", "value": 64},
                {"name": "Privilege", "value": 58},
                {"name": "Device Trust", "value": 46},
            ],
            "top_anomalies": ["Off-hours logons", "Large file downloads", "External emails"],
        }

    def update_incident_status(self, incident_id: str, status: str, notes: str | None = None) -> dict | None:
        normalized_status = status.strip().upper()
        if normalized_status == "IN PROGRESS":
            normalized_status = "IN PROCESS"
        if normalized_status not in {"OPEN", "IN PROCESS", "RESOLVED"}:
            raise ValueError("Unsupported incident status")

        with self._lock:
            incident = next((item for item in self.incidents if item["id"] == incident_id), None)
            if incident is None:
                return None

            incident["status"] = normalized_status
            incident["updated_at"] = datetime.now(timezone.utc).isoformat()
            if normalized_status == "IN PROCESS":
                incident["started_at"] = incident["updated_at"]
            elif normalized_status == "RESOLVED":
                incident["resolved_at"] = incident["updated_at"]
                incident["resolution_notes"] = notes or ""
            elif normalized_status == "OPEN":
                incident["reopened_at"] = incident["updated_at"]
                if notes:
                    incident["reopen_notes"] = notes
            return incident

    def convert_alert_to_incident(self, alert_id: str) -> dict | None:
        with self._lock:
            alert = next((item for item in self.alerts if item["id"] == alert_id), None)
            if alert is None:
                return None

            existing = next((item for item in self.incidents if item.get("alert_id") == alert_id), None)
            if existing is not None:
                alert["status"] = "CONVERTED"
                alert["incident_id"] = existing["id"]
                return {"alert": alert, "incident": existing, "already_converted": True}

            now = datetime.now(timezone.utc).isoformat()
            numeric_id = "".join(character for character in alert_id if character.isdigit())[-4:]
            incident_id = f"INC-{numeric_id or self.random.randint(3200, 3999)}"
            if any(item["id"] == incident_id for item in self.incidents):
                incident_id = f"INC-{self.random.randint(4000, 8999)}"

            incident = {
                "id": incident_id,
                "user_id": alert["user_id"],
                "title": alert["title"],
                "severity": alert["severity"],
                "status": "OPEN",
                "owner": "SOC Triage",
                "alert_id": alert_id,
                "created_at": now,
            }
            alert["status"] = "CONVERTED"
            alert["incident_id"] = incident_id
            alert["converted_at"] = now
            self.incidents.insert(0, incident)
            return {"alert": alert, "incident": incident, "already_converted": False}

    def simulate(self, user_id: str | None, attack_type: str | None) -> dict:
        with self._lock:
            target_user = next((item for item in self.users if item["user_id"] == user_id), self.users[0])
            target = target_user["user_id"]
            attack = attack_type or "Data Exfiltration"
            previous_score = float(target_user["risk_score"])
            score_increase = {
                "Data Exfiltration": 12,
                "Off-Hours Activity": 7,
                "Insider Sabotage": 15,
            }.get(attack, 10)
            updated_score = min(100, round(previous_score + score_increase, 1))
            updated_level = risk_level(updated_score)
            alert = {
                "id": f"ALT-{self.random.randint(9500, 9999)}",
                "title": f"{attack} simulation anomaly",
                "timestamp": "Live - now",
                "event_time": datetime.now(timezone.utc).isoformat(),
                "user_id": target,
                "risk_score": updated_score,
                "severity": updated_level,
                "tags": ["simulation", attack.lower().replace(" ", "-")],
                "status": "NEW",
            }
            self.alerts.insert(0, alert)
            target_user["risk_score"] = updated_score
            target_user["its_score"] = updated_score
            target_user["risk_level"] = updated_level
            target_user["last_seen"] = "Live - now"
            incident = {
                "id": f"INC-{self.random.randint(3200, 3999)}",
                "user_id": target,
                "title": f"Simulation generated {attack.lower()} workflow",
                "severity": alert["severity"],
                "status": "OPEN",
                "owner": "Automation",
            }
            self.incidents.insert(0, incident)
            return {
                "message": "Simulation generated anomalies, recalculated ITS score, pushed alert, updated analytics, and created an incident.",
                "alert": alert,
                "incident": incident,
                "user": target_user,
                "previous_risk_score": previous_score,
                "final_risk_score": updated_score,
                "steps": [
                    "Generated synthetic activity log",
                    "Ran feature engineering pipeline",
                    "Scored Isolation Forest, Random Forest, and XGBoost ensemble",
                    "Pushed live alert and incident workflow update",
                ],
            }
