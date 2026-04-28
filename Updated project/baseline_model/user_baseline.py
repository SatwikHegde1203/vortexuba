from __future__ import annotations

import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler


class UserBaselineModel:
    def __init__(self, random_state: int = 42):
        self.random_state = random_state

    def compute_user_profiles(self, df: pd.DataFrame) -> dict[str, dict]:
        profiles: dict[str, dict] = {}
        for user_id, group in df.groupby("user_id"):
            profiles[user_id] = {
                "average_login_hour": float(group["login_hour"].mean()),
                "login_deviation": float(group["login_time_deviation"].mean()),
                "normal_devices": sorted(group["device_id"].astype(str).unique().tolist()),
                "normal_ip_prefixes": sorted(group["ip_address"].astype(str).str.split(".", regex=False).str[:3].str.join(".").unique().tolist()),
                "average_data_usage": float(group["data_volume"].mean()),
            }
        return profiles

    def train(self, df: pd.DataFrame, feature_cols: list[str], model_dir: str) -> dict:
        Path(model_dir).mkdir(parents=True, exist_ok=True)
        x = df[feature_cols].fillna(0)

        scaler = StandardScaler()
        x_scaled = scaler.fit_transform(x)

        model = IsolationForest(
            n_estimators=250,
            contamination=0.08,
            random_state=self.random_state,
        )
        model.fit(x_scaled)

        profiles = self.compute_user_profiles(df)

        artifacts = {
            "model": model,
            "scaler": scaler,
            "feature_cols": feature_cols,
            "profiles": profiles,
        }

        joblib.dump({"model": model, "scaler": scaler, "feature_cols": feature_cols}, Path(model_dir) / "isolation_forest.joblib")
        with open(Path(model_dir) / "user_profiles.json", "w", encoding="utf-8") as f:
            json.dump(profiles, f, indent=2)

        return artifacts
