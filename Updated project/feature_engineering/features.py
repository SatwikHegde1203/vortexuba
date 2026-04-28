from __future__ import annotations

import numpy as np
import pandas as pd


def _mark_new_entity(df: pd.DataFrame, key: str) -> pd.Series:
    seen: dict[str, set[str]] = {}
    flags = []
    for _, row in df.iterrows():
        user = row["user_id"]
        value = str(row[key])
        if user not in seen:
            seen[user] = set()
        flags.append(0 if value in seen[user] else 1)
        seen[user].add(value)
    return pd.Series(flags, index=df.index)


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    data = df.copy()
    data["login_hour"] = data["login_time"].dt.hour + data["login_time"].dt.minute / 60.0

    user_avg_login = data.groupby("user_id")["login_hour"].transform("mean")
    data["login_time_deviation"] = (data["login_hour"] - user_avg_login).abs()

    data["failed_login"] = (data["event_type"] == "login_failed").astype(int)
    data["failed_login_ratio"] = (
        data.groupby("user_id")["failed_login"]
        .transform(lambda s: s.rolling(window=20, min_periods=1).mean())
        .fillna(0)
    )

    data["new_device_flag"] = _mark_new_entity(data, "device_id")
    data["new_ip_flag"] = _mark_new_entity(data, "ip_address")

    sensitivity_map = {"low": 1, "medium": 2, "high": 3, "critical": 4}
    data["sensitive_file_score"] = data["file_sensitivity"].map(sensitivity_map).fillna(1)

    user_median_vol = data.groupby("user_id")["data_volume"].transform("median").replace(0, 1)
    data["data_volume_spike"] = (data["data_volume"] / user_median_vol).clip(upper=20)

    data["privilege_escalation_flag"] = data["privilege_action"].isin(["escalate", "admin_grant"]).astype(int)

    data["hour_sin"] = np.sin(2 * np.pi * data["hour"] / 24)
    data["hour_cos"] = np.cos(2 * np.pi * data["hour"] / 24)

    return data


def model_features() -> list[str]:
    return [
        "login_time_deviation",
        "failed_login_ratio",
        "new_device_flag",
        "new_ip_flag",
        "sensitive_file_score",
        "data_volume_spike",
        "privilege_escalation_flag",
        "hour_sin",
        "hour_cos",
        "is_weekend",
    ]
