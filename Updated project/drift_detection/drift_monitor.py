from __future__ import annotations

import pandas as pd
from river import drift


def detect_behavior_drift(df: pd.DataFrame) -> tuple[pd.DataFrame, bool]:
    data = df.copy().sort_values(["user_id", "timestamp"]).reset_index(drop=True)
    data["drift_flag"] = 0

    detectors: dict[str, drift.ADWIN] = {}
    drift_count = 0

    for idx, row in data.iterrows():
        user = row["user_id"]
        if user not in detectors:
            detectors[user] = drift.ADWIN()

        score = float(row["final_anomaly_score"])
        detectors[user].update(score)
        if detectors[user].drift_detected:
            data.at[idx, "drift_flag"] = 1
            drift_count += 1

    return data, drift_count > 0
