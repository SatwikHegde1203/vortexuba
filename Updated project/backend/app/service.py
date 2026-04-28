from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd
from faker import Faker
from pyod.models.copod import COPOD
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

from app.config import DB_PATH, NUM_DAYS, NUM_USERS, RANDOM_SEED


def risk_level(score: float) -> str:
    if score <= 30:
        return "Low"
    if score <= 60:
        return "Medium"
    if score <= 80:
        return "High"
    return "Critical"


class InsiderThreatService:
    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = Path(db_path)
        self.rng = np.random.default_rng(RANDOM_SEED)
        self.fake = Faker()
        Faker.seed(RANDOM_SEED)

        self._lock = threading.RLock()
        self.users_df = pd.DataFrame()
        self.events_df = pd.DataFrame()
        self.refresh()

    def refresh(self) -> None:
        with self._lock:
            users = self._generate_users(NUM_USERS)
            raw_events = self._generate_events(users, NUM_DAYS)
            scored = self._score_events(raw_events)
            enriched = self._correlate_attack_chains(scored)
            users_snapshot = self._build_user_snapshot(enriched)

            self.users_df = users_snapshot
            self.events_df = enriched.sort_values("timestamp").reset_index(drop=True)
            self._persist()

    def _generate_users(self, num_users: int) -> pd.DataFrame:
        roles = ["Analyst", "Engineer", "Manager", "Admin", "Executive"]
        role_probs = [0.34, 0.30, 0.18, 0.12, 0.06]
        departments = ["Security", "Finance", "Operations", "Engineering", "HR", "Legal"]

        rows: list[dict] = []
        for i in range(1, num_users + 1):
            role = str(self.rng.choice(roles, p=role_probs))
            department = str(self.rng.choice(departments))
            rows.append(
                {
                    "user_id": f"U{i:03d}",
                    "full_name": self.fake.name(),
                    "role": role,
                    "department": department,
                    "device_trust": float(np.clip(self.rng.normal(0.84, 0.1), 0.5, 0.98)),
                    "baseline_login_hour": float(np.clip(self.rng.normal(9.1, 1.4), 6, 12.5)),
                    "preferred_file_sensitivity": int(self.rng.choice([1, 2, 3, 4], p=[0.35, 0.33, 0.22, 0.10])),
                }
            )
        return pd.DataFrame(rows)

    def _generate_events(self, users: pd.DataFrame, days: int) -> pd.DataFrame:
        event_types = [
            "normal_activity",
            "login_anomaly",
            "privilege_escalation",
            "sensitive_file_access",
            "data_exfiltration",
        ]

        start = datetime.now().replace(hour=8, minute=0, second=0, microsecond=0) - timedelta(days=days)
        threat_users = set(self.rng.choice(users["user_id"], size=max(18, int(len(users) * 0.12)), replace=False).tolist())

        rows: list[dict] = []
        for _, user in users.iterrows():
            suspicious_count = 0
            staged_day = int(self.rng.integers(3, max(days - 4, 4)))

            for day_idx in range(days):
                ts = start + timedelta(days=day_idx, hours=float(np.clip(self.rng.normal(user["baseline_login_hour"], 1.8), 0, 23)))
                ts = ts + timedelta(minutes=int(self.rng.integers(0, 59)))

                is_threat = user["user_id"] in threat_users
                event_type = "normal_activity"

                login_dev = abs(float(np.clip(self.rng.normal(0.7, 0.55), 0, 5)))
                data_dev = float(np.clip(self.rng.normal(0.85, 0.6), 0, 6))
                file_sensitivity = int(self.rng.choice([1, 2, 3, 4], p=[0.32, 0.34, 0.22, 0.12]))
                privilege_score = float(np.clip(self.rng.normal(0.15, 0.2), 0, 1.0))
                new_device_flag = int(self.rng.random() < 0.05)

                if is_threat and staged_day <= day_idx <= staged_day + 3:
                    stage = day_idx - staged_day
                    if stage == 0:
                        event_type = "login_anomaly"
                        login_dev = float(np.clip(self.rng.normal(3.4, 0.7), 1.8, 6))
                        new_device_flag = 1
                    elif stage == 1:
                        event_type = "privilege_escalation"
                        privilege_score = float(np.clip(self.rng.normal(0.8, 0.1), 0.55, 1.0))
                        login_dev = max(login_dev, 2.0)
                    elif stage == 2:
                        event_type = "sensitive_file_access"
                        file_sensitivity = int(self.rng.choice([3, 4], p=[0.25, 0.75]))
                        data_dev = float(np.clip(self.rng.normal(2.5, 0.7), 1.2, 5.5))
                    else:
                        event_type = "data_exfiltration"
                        data_dev = float(np.clip(self.rng.normal(4.2, 0.8), 2.3, 7.5))
                        file_sensitivity = 4
                        privilege_score = max(privilege_score, 0.6)

                if event_type != "normal_activity" or login_dev > 2.3 or data_dev > 2.6 or privilege_score > 0.6:
                    suspicious_count += 1

                rows.append(
                    {
                        "timestamp": ts,
                        "user_id": user["user_id"],
                        "full_name": user["full_name"],
                        "role": user["role"],
                        "department": user["department"],
                        "device_id": f"D-{self.rng.integers(100, 999)}",
                        "file_id": f"F-{self.rng.integers(1000, 9999)}",
                        "event_type": event_type,
                        "login_deviation": round(login_dev, 3),
                        "data_deviation": round(data_dev, 3),
                        "file_sensitivity": int(file_sensitivity),
                        "privilege_score": round(privilege_score, 3),
                        "new_device_flag": int(new_device_flag),
                        "device_trust": float(user["device_trust"]),
                        "suspicious_event_count": int(suspicious_count),
                    }
                )

        return pd.DataFrame(rows)

    def _score_events(self, events: pd.DataFrame) -> pd.DataFrame:
        df = events.copy().sort_values(["user_id", "timestamp"]).reset_index(drop=True)

        feature_cols = [
            "login_deviation",
            "data_deviation",
            "file_sensitivity",
            "privilege_score",
            "new_device_flag",
            "suspicious_event_count",
        ]

        x = df[feature_cols].fillna(0)
        scaler = StandardScaler()
        x_scaled = scaler.fit_transform(x)

        iso = IsolationForest(n_estimators=220, contamination=0.09, random_state=RANDOM_SEED)
        iso.fit(x_scaled)
        iso_raw = -iso.decision_function(x_scaled)
        iso_score = (iso_raw - iso_raw.min()) / (iso_raw.max() - iso_raw.min() + 1e-9)

        copod = COPOD()
        copod.fit(x_scaled)
        pyod_raw = copod.decision_scores_
        pyod_score = (pyod_raw - pyod_raw.min()) / (pyod_raw.max() - pyod_raw.min() + 1e-9)

        anomaly_score = 0.7 * iso_score + 0.3 * pyod_score
        df["anomaly_score"] = anomaly_score

        peer_feature_cols = ["login_deviation", "data_deviation", "file_sensitivity", "privilege_score"]
        peer_stats = df.groupby(["role", "department"])[peer_feature_cols].agg(["mean", "std"]).reset_index()
        peer_stats.columns = [
            "_".join([str(c) for c in col if c]).rstrip("_") if isinstance(col, tuple) else str(col)
            for col in peer_stats.columns
        ]

        temp = df.merge(peer_stats, on=["role", "department"], how="left")
        z_components: list[pd.Series] = []
        for col in peer_feature_cols:
            mean_col = f"{col}_mean"
            std_col = f"{col}_std"
            z = (temp[col] - temp[mean_col]) / temp[std_col].replace(0, 1)
            z_components.append(z.abs().fillna(0))

        peer_score = pd.concat(z_components, axis=1).mean(axis=1)
        peer_score = peer_score / (peer_score.max() + 1e-9)
        df["peer_score"] = peer_score

        final_anomaly = (0.62 * df["anomaly_score"] + 0.38 * df["peer_score"]).clip(0, 1)

        role_criticality = {
            "Analyst": 1.0,
            "Engineer": 1.08,
            "Manager": 1.18,
            "Admin": 1.35,
            "Executive": 1.42,
        }
        sensitivity_weight = {1: 0.92, 2: 1.05, 3: 1.2, 4: 1.35}

        role_w = df["role"].map(role_criticality).fillna(1.0)
        sens_w = df["file_sensitivity"].map(sensitivity_weight).fillna(1.0)
        device_trust_w = np.where(df["new_device_flag"] == 1, 1.22, 0.93) * (1.08 - (df["device_trust"] - 0.5))
        repeat_w = 1 + np.log1p(df["suspicious_event_count"]) / 3.0

        context_weight = role_w * sens_w * device_trust_w * repeat_w
        rraw = final_anomaly * context_weight
        multiplier = 1 + np.log1p(df["suspicious_event_count"])
        risk_raw = rraw * multiplier

        risk = 100 * (risk_raw - risk_raw.min()) / (risk_raw.max() - risk_raw.min() + 1e-9)
        df["risk_score"] = risk.clip(0, 100).round(2)
        df["risk_level"] = df["risk_score"].apply(risk_level)

        df["suspicious_actions"] = df.apply(self._extract_actions, axis=1)
        df["explanation"] = df.apply(self._build_explanation, axis=1)

        return df

    def _correlate_attack_chains(self, scored: pd.DataFrame) -> pd.DataFrame:
        df = scored.copy().sort_values(["user_id", "timestamp"]).reset_index(drop=True)
        df["attack_chain_detected"] = 0

        for user_id, grp in df.groupby("user_id"):
            indexes = grp.index.tolist()
            for i, idx in enumerate(indexes):
                if df.at[idx, "event_type"] != "login_anomaly":
                    continue

                ts0 = df.at[idx, "timestamp"]
                window = grp[(grp["timestamp"] >= ts0) & (grp["timestamp"] <= ts0 + timedelta(days=3))]
                has_priv = (window["event_type"] == "privilege_escalation").any()
                has_exfil = (window["event_type"] == "data_exfiltration").any()
                has_sensitive = (window["event_type"] == "sensitive_file_access").any()

                if has_priv and has_exfil and has_sensitive:
                    df.loc[window.index, "attack_chain_detected"] = 1

        df.loc[df["attack_chain_detected"] == 1, "risk_score"] = (
            df.loc[df["attack_chain_detected"] == 1, "risk_score"] * 1.15
        ).clip(0, 100)
        df["risk_level"] = df["risk_score"].apply(risk_level)
        return df

    def _extract_actions(self, row: pd.Series) -> list[str]:
        actions: list[str] = []
        if row["login_deviation"] > 2.6:
            actions.append("Login anomaly")
        if row["privilege_score"] > 0.6:
            actions.append("Privilege escalation")
        if row["file_sensitivity"] >= 3:
            actions.append("Sensitive file access")
        if row["data_deviation"] > 2.5:
            actions.append("Data volume spike")
        if row["new_device_flag"] == 1:
            actions.append("Unknown device activity")
        return actions or ["Behavioral deviation"]

    def _build_explanation(self, row: pd.Series) -> str:
        features = [
            ("login pattern", row["login_deviation"]),
            ("data transfer", row["data_deviation"]),
            ("file sensitivity", row["file_sensitivity"]),
            ("privilege activity", row["privilege_score"] * 4),
            ("peer deviation", row["peer_score"] * 4),
        ]
        top = sorted(features, key=lambda x: x[1], reverse=True)[:3]
        names = ", ".join(x[0] for x in top)
        return f"Elevated risk from {names}."

    def _build_user_snapshot(self, events: pd.DataFrame) -> pd.DataFrame:
        latest = events.sort_values("timestamp").groupby("user_id").tail(1).copy()

        recent = events.sort_values("timestamp").groupby("user_id").tail(5)
        actions = recent.groupby("user_id")["suspicious_actions"].apply(
            lambda rows: sorted({item for arr in rows for item in arr})[:4]
        )

        latest = latest.merge(actions.rename("top_actions"), on="user_id", how="left")
        latest["top_actions"] = latest["top_actions"].apply(lambda v: v if isinstance(v, list) else ["Behavioral deviation"])
        latest["last_seen"] = latest["timestamp"]

        out = latest[
            [
                "user_id",
                "full_name",
                "role",
                "department",
                "risk_score",
                "risk_level",
                "anomaly_score",
                "peer_score",
                "top_actions",
                "explanation",
                "last_seen",
                "login_deviation",
                "data_deviation",
                "file_sensitivity",
            ]
        ].rename(columns={"top_actions": "suspicious_actions"})

        return out.sort_values("risk_score", ascending=False).reset_index(drop=True)

    def _persist(self) -> None:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(self.db_path)
        try:
            users = self.users_df.copy()
            users["suspicious_actions"] = users["suspicious_actions"].apply(json.dumps)
            users.to_sql("analytics_users", conn, if_exists="replace", index=False)

            events = self.events_df.copy()
            events["suspicious_actions"] = events["suspicious_actions"].apply(json.dumps)
            events.to_sql("analytics_events", conn, if_exists="replace", index=False)
        finally:
            conn.close()

    def get_users(
        self,
        search: str | None = None,
        risk_level_filter: str | None = None,
        department: str | None = None,
        limit: int = 120,
    ) -> list[dict]:
        with self._lock:
            df = self.users_df.copy()

        if search:
            df = df[df["user_id"].str.contains(search, case=False, na=False) | df["full_name"].str.contains(search, case=False, na=False)]
        if risk_level_filter:
            df = df[df["risk_level"].str.lower() == risk_level_filter.lower()]
        if department:
            df = df[df["department"].str.lower() == department.lower()]

        df = df.sort_values("risk_score", ascending=False).head(limit)
        records = df.to_dict(orient="records")
        for rec in records:
            if isinstance(rec.get("suspicious_actions"), str):
                rec["suspicious_actions"] = json.loads(rec["suspicious_actions"])
        return records

    def get_risk_summary(self) -> dict:
        with self._lock:
            users = self.users_df.copy()
            events = self.events_df.copy()

        metrics = {
            "total_users": int(len(users)),
            "high_risk_users": int((users["risk_score"] >= 75).sum()),
            "active_anomalies": int((events["anomaly_score"] >= 0.65).sum()),
            "average_risk_score": round(float(users["risk_score"].mean()), 2),
        }

        bins = np.array([0, 20, 40, 60, 80, 100])
        counts, _ = np.histogram(users["risk_score"], bins=bins)
        histogram = [
            {"bin": f"{int(bins[i])}-{int(bins[i + 1])}", "count": int(counts[i])}
            for i in range(len(counts))
        ]

        heat_df = users.copy()
        heat_df["risk_band"] = pd.cut(
            heat_df["risk_score"],
            bins=[-0.1, 30, 60, 80, 100],
            labels=["Low", "Medium", "High", "Critical"],
        )
        department_heatmap = (
            heat_df.groupby(["department", "risk_band"], observed=True)
            .size()
            .reset_index(name="count")
            .to_dict(orient="records")
        )

        trend = (
            events.assign(day=events["timestamp"].dt.date)
            .groupby("day")
            .agg(avg_anomaly=("anomaly_score", "mean"), avg_risk=("risk_score", "mean"), alerts=("risk_score", lambda s: int((s >= 75).sum())))
            .reset_index()
        )
        anomaly_trend = [
            {
                "day": str(row["day"]),
                "avg_anomaly": round(float(row["avg_anomaly"]), 4),
                "avg_risk": round(float(row["avg_risk"]), 2),
                "alerts": int(row["alerts"]),
            }
            for _, row in trend.iterrows()
        ]

        role_clusters = users.groupby("role").agg(avg_risk=("risk_score", "mean"), users=("user_id", "count")).reset_index()
        peer_clusters = []
        for _, row in role_clusters.iterrows():
            role_users = users[users["role"] == row["role"]].sort_values("risk_score", ascending=False)
            outliers = role_users.head(4)["user_id"].tolist()
            peer_clusters.append(
                {
                    "role": row["role"],
                    "users": int(row["users"]),
                    "avg_risk": round(float(row["avg_risk"]), 2),
                    "outliers": outliers,
                }
            )

        relation_sample = events.sort_values("risk_score", ascending=False).head(320)
        user_nodes = sorted(relation_sample["user_id"].unique().tolist())[:40]
        file_nodes = sorted(relation_sample["file_id"].unique().tolist())[:28]
        device_nodes = sorted(relation_sample["device_id"].unique().tolist())[:28]

        nodes = []
        for u in user_nodes:
            risk = float(users.loc[users["user_id"] == u, "risk_score"].iloc[0]) if (users["user_id"] == u).any() else 0
            nodes.append({"id": u, "type": "user", "risk": round(risk, 2)})
        nodes.extend({"id": f, "type": "file", "risk": 0} for f in file_nodes)
        nodes.extend({"id": d, "type": "device", "risk": 0} for d in device_nodes)

        rel = relation_sample[relation_sample["user_id"].isin(user_nodes)]
        rel = rel[rel["file_id"].isin(file_nodes) & rel["device_id"].isin(device_nodes)]

        edges = []
        for _, row in rel.head(240).iterrows():
            edges.append({"source": row["user_id"], "target": row["file_id"], "kind": "access"})
            edges.append({"source": row["user_id"], "target": row["device_id"], "kind": "device"})

        return {
            "metrics": metrics,
            "histogram": histogram,
            "department_heatmap": department_heatmap,
            "anomaly_trend": anomaly_trend,
            "peer_clusters": peer_clusters,
            "relationship_graph": {"nodes": nodes, "edges": edges[:320]},
        }

    def get_anomalies(self, limit: int = 120) -> list[dict]:
        with self._lock:
            df = self.events_df.copy()

        out = df[df["risk_score"] >= 60].sort_values("risk_score", ascending=False).head(limit)
        columns = [
            "timestamp",
            "user_id",
            "event_type",
            "risk_score",
            "risk_level",
            "anomaly_score",
            "peer_score",
            "login_deviation",
            "data_deviation",
            "file_sensitivity",
            "explanation",
        ]
        return out[columns].to_dict(orient="records")

    def get_system_status(self) -> dict:
        with self._lock:
            users = self.users_df.copy()
            events = self.events_df.copy()

        return {
            "service_status": "online",
            "generated_at": datetime.now().isoformat(),
            "db_path": str(self.db_path),
            "total_users": int(len(users)),
            "event_count": int(len(events)),
            "high_risk_users": int((users["risk_score"] >= 75).sum()),
            "model_ready": bool(not users.empty and not events.empty),
        }

    def get_reports(self, limit: int = 120) -> dict:
        with self._lock:
            users = self.users_df.copy().sort_values("risk_score", ascending=False)
            events = self.events_df.copy().sort_values("timestamp", ascending=False)

        top_users = users.head(20)[
            ["user_id", "full_name", "role", "department", "risk_score", "risk_level", "explanation"]
        ].to_dict(orient="records")

        recent_anomalies = events[events["risk_score"] >= 60].head(limit)[
            [
                "timestamp",
                "user_id",
                "event_type",
                "risk_score",
                "risk_level",
                "anomaly_score",
                "peer_score",
                "explanation",
            ]
        ].to_dict(orient="records")

        attack_chain_events = events[events["attack_chain_detected"] == 1].head(80)[
            ["timestamp", "user_id", "event_type", "risk_score", "risk_level"]
        ].to_dict(orient="records")

        return {
            "generated_at": datetime.now().isoformat(),
            "metrics": self.get_risk_summary()["metrics"],
            "top_users": top_users,
            "recent_anomalies": recent_anomalies,
            "attack_chain_events": attack_chain_events,
        }

    def get_user(self, user_id: str) -> dict | None:
        with self._lock:
            user_df = self.users_df[self.users_df["user_id"] == user_id].copy()
            events = self.events_df[self.events_df["user_id"] == user_id].copy().sort_values("timestamp")

        if user_df.empty:
            return None

        user = user_df.iloc[0].to_dict()
        if isinstance(user.get("suspicious_actions"), str):
            user["suspicious_actions"] = json.loads(user["suspicious_actions"])

        risk_timeline = [
            {
                "timestamp": row["timestamp"].isoformat(),
                "risk_score": float(row["risk_score"]),
                "anomaly_score": float(row["anomaly_score"]),
                "peer_score": float(row["peer_score"]),
            }
            for _, row in events.tail(30).iterrows()
        ]

        attack_timeline_rows = events[
            events["event_type"].isin(["login_anomaly", "privilege_escalation", "sensitive_file_access", "data_exfiltration"])
        ].tail(18)
        icons = {
            "login_anomaly": "login",
            "privilege_escalation": "shield-alert",
            "sensitive_file_access": "file-lock",
            "data_exfiltration": "upload-cloud",
        }
        attack_timeline = [
            {
                "timestamp": row["timestamp"].isoformat(),
                "stage": row["event_type"],
                "icon": icons.get(row["event_type"], "activity"),
                "risk_score": float(row["risk_score"]),
            }
            for _, row in attack_timeline_rows.iterrows()
        ]

        recent_cols = [
            "timestamp",
            "event_type",
            "login_deviation",
            "data_deviation",
            "file_sensitivity",
            "risk_score",
            "risk_level",
            "explanation",
        ]
        recent_events = events.tail(22)[recent_cols].to_dict(orient="records")

        return {
            "user": user,
            "risk_timeline": risk_timeline,
            "attack_timeline": attack_timeline,
            "recent_events": recent_events,
        }

    def simulate_attack(self, user_id: str | None = None) -> dict:
        with self._lock:
            if self.users_df.empty:
                self.refresh()

            users = self.users_df.sort_values("risk_score")
            if user_id and user_id in set(users["user_id"]):
                target_id = user_id
            else:
                candidates = users[users["risk_score"] < 80]
                target_id = str(candidates.iloc[len(candidates) // 2]["user_id"]) if not candidates.empty else str(users.iloc[0]["user_id"])

            target_idx = self.users_df.index[self.users_df["user_id"] == target_id][0]
            current_score = float(self.users_df.at[target_idx, "risk_score"])

            sequence = [
                ("login_anomaly", "Unusual off-hour login detected", 8),
                ("privilege_escalation", "Privilege escalation request succeeded", 11),
                ("sensitive_file_access", "Critical file repository accessed", 13),
                ("data_exfiltration", "Large outbound transfer initiated", 16),
                ("data_spike", "Abnormal data volume spike observed", 10),
            ]

            steps: list[dict] = []
            now = datetime.now().replace(microsecond=0)
            latest_event = self.events_df[self.events_df["user_id"] == target_id].sort_values("timestamp").tail(1)
            if latest_event.empty:
                raise ValueError("Target user has no baseline events")
            base = latest_event.iloc[0].to_dict()

            for i, (stage, description, increase) in enumerate(sequence):
                current_score = min(100.0, current_score + increase + float(self.rng.uniform(0.0, 3.2)))
                steps.append(
                    {
                        "order": i + 1,
                        "stage": stage,
                        "description": description,
                        "risk_score": round(current_score, 2),
                    }
                )

                new_row = dict(base)
                new_row["timestamp"] = now + timedelta(minutes=i * 8)
                new_row["event_type"] = stage if stage != "data_spike" else "data_exfiltration"
                new_row["login_deviation"] = float(base["login_deviation"] + 0.4 * i)
                new_row["data_deviation"] = float(base["data_deviation"] + 0.8 * i)
                new_row["privilege_score"] = float(min(1.0, base["privilege_score"] + 0.15 * i))
                new_row["file_sensitivity"] = int(min(4, base["file_sensitivity"] + 1))
                new_row["new_device_flag"] = 1
                new_row["suspicious_event_count"] = int(base["suspicious_event_count"] + i + 1)
                new_row["anomaly_score"] = float(min(1.0, base["anomaly_score"] + 0.07 * i))
                new_row["peer_score"] = float(min(1.0, base["peer_score"] + 0.05 * i))
                new_row["risk_score"] = round(current_score, 2)
                new_row["risk_level"] = risk_level(current_score)
                new_row["suspicious_actions"] = self._extract_actions(pd.Series(new_row))
                new_row["explanation"] = f"Simulated stage: {description}."
                new_row["attack_chain_detected"] = 1
                self.events_df = pd.concat([self.events_df, pd.DataFrame([new_row])], ignore_index=True)

            self.users_df.at[target_idx, "risk_score"] = round(current_score, 2)
            self.users_df.at[target_idx, "risk_level"] = risk_level(current_score)
            self.users_df.at[target_idx, "explanation"] = "Risk elevated by simulated insider sequence."
            self.users_df.at[target_idx, "suspicious_actions"] = [
                "Login anomaly",
                "Privilege escalation",
                "Sensitive file access",
                "Data volume spike",
            ]
            self.users_df.at[target_idx, "last_seen"] = datetime.now().replace(microsecond=0)

            self.users_df = self.users_df.sort_values("risk_score", ascending=False).reset_index(drop=True)
            self.events_df = self.events_df.sort_values("timestamp").reset_index(drop=True)
            self._persist()

            return {
                "user_id": target_id,
                "steps": steps,
                "final_risk_score": round(current_score, 2),
                "final_risk_level": risk_level(current_score),
                "message": "Simulation completed and risk model updated.",
            }
