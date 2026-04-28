from __future__ import annotations

import pandas as pd
from sklearn.preprocessing import LabelEncoder


CATEGORICAL_COLS = [
    "role",
    "department",
    "device_id",
    "ip_address",
    "event_type",
    "file_sensitivity",
    "privilege_action",
]


def preprocess_logs(df: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, LabelEncoder]]:
    data = df.copy()
    data["timestamp"] = pd.to_datetime(data["timestamp"])
    data["login_time"] = pd.to_datetime(data["login_time"])
    data = data.sort_values(["user_id", "timestamp"]).reset_index(drop=True)

    data["file_name"] = data["file_name"].fillna("unknown")
    data["data_volume"] = data["data_volume"].fillna(data["data_volume"].median())

    encoders: dict[str, LabelEncoder] = {}
    for col in CATEGORICAL_COLS:
        encoder = LabelEncoder()
        data[f"{col}_enc"] = encoder.fit_transform(data[col].astype(str))
        encoders[col] = encoder

    data["hour"] = data["timestamp"].dt.hour
    data["day_of_week"] = data["timestamp"].dt.dayofweek
    data["is_weekend"] = (data["day_of_week"] >= 5).astype(int)
    return data, encoders
