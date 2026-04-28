from __future__ import annotations

import numpy as np
import pandas as pd


def _risk_level(score: float, levels: dict[str, int]) -> str:
    if score <= levels["low"]:
        return "Low"
    if score <= levels["medium"]:
        return "Medium"
    if score <= levels["high"]:
        return "High"
    return "Critical"


def assign_risk_levels(data: pd.DataFrame, levels: dict[str, int]) -> pd.DataFrame:
    out = data.copy()
    out["risk_level"] = out["risk_score"].apply(lambda x: _risk_level(float(x), levels))
    return out


def score_risk(df: pd.DataFrame, config: dict) -> pd.DataFrame:
    data = df.copy()

    role_weight = data["role"].map(config["role_criticality"]).fillna(1.0)
    sensitivity_weight = data["file_sensitivity"].map(config["sensitivity_weight"]).fillna(1.0)
    device_trust = np.where(data["new_device_flag"] == 1, 1.25, 0.9)

    daily_counts = data.groupby(["user_id", data["timestamp"].dt.date])["event_type"].transform("count")
    event_frequency = (daily_counts / (daily_counts.median() + 1e-9)).clip(lower=0.5, upper=2.0)

    context_weight = role_weight * sensitivity_weight * device_trust * event_frequency
    raw_risk = data["final_anomaly_score"] * context_weight

    suspicious_flag = (
        (data["anomaly_flag"] == 1)
        | (data["new_device_flag"] == 1)
        | (data["privilege_escalation_flag"] == 1)
        | (data["data_volume_spike"] > 2)
    ).astype(int)
    data["suspicious_event_count"] = suspicious_flag.groupby(data["user_id"]).cumsum()

    multiplier = 1 + np.log1p(data["suspicious_event_count"])
    final_risk = raw_risk * multiplier

    min_r, max_r = final_risk.min(), final_risk.max()
    norm_risk = 100 * (final_risk - min_r) / (max_r - min_r + 1e-9)

    data["risk_score"] = norm_risk.round(2)
    data["context_weight"] = context_weight

    return assign_risk_levels(data, config["risk_levels"])
