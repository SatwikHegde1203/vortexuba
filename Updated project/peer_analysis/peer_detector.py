from __future__ import annotations

import numpy as np
import pandas as pd


def compute_peer_deviation(df: pd.DataFrame, feature_cols: list[str]) -> pd.DataFrame:
    data = df.copy()

    peer_stats = (
        data.groupby(["role", "department"])[feature_cols]
        .agg(["mean", "std"])
        .reset_index()
    )
    peer_stats.columns = [
        "_".join([str(c) for c in col if c]).rstrip("_") if isinstance(col, tuple) else str(col)
        for col in peer_stats.columns
    ]

    for col in feature_cols:
        data = data.merge(
            peer_stats[["role", "department", f"{col}_mean", f"{col}_std"]],
            on=["role", "department"],
            how="left",
        )

        mean_col = f"{col}_mean"
        std_col = f"{col}_std"
        z = (data[col] - data[mean_col]) / data[std_col].replace(0, 1)
        data[f"peer_z_{col}"] = z.abs()
        data = data.drop(columns=[mean_col, std_col])

    z_cols = [f"peer_z_{c}" for c in feature_cols]
    data["peer_deviation_score"] = data[z_cols].mean(axis=1).replace([np.inf, -np.inf], np.nan).fillna(0)
    max_peer = data["peer_deviation_score"].max() + 1e-9
    data["peer_deviation_score"] = data["peer_deviation_score"] / max_peer

    data["final_anomaly_score"] = 0.6 * data["anomaly_score"] + 0.4 * data["peer_deviation_score"]

    return data
