from __future__ import annotations

import pandas as pd


def extract_suspicious_activities(df: pd.DataFrame) -> pd.DataFrame:
    data = df.copy()
    activities: list[list[str]] = []

    for _, row in data.iterrows():
        reasons: list[str] = []
        if row["login_time_deviation"] > 3.5:
            reasons.append("Login outside baseline hours")
        if row["new_device_flag"] == 1:
            reasons.append("Unknown device login")
        if row["new_ip_flag"] == 1:
            reasons.append("Unknown IP usage")
        if row["sensitive_file_score"] >= 3:
            reasons.append("Sensitive file access")
        if row["data_volume_spike"] > 2.2:
            reasons.append("Large data transfer")
        if row["privilege_escalation_flag"] == 1:
            reasons.append("Privilege escalation")
        if row["anomaly_flag"] == 1 and not reasons:
            reasons.append("General anomalous activity")

        activities.append(reasons)

    data["suspicious_activities"] = activities
    data["suspicious_activity_text"] = data["suspicious_activities"].apply(lambda x: "; ".join(x) if x else "None")
    return data
