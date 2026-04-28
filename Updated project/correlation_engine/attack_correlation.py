from __future__ import annotations

from datetime import timedelta

import pandas as pd


def detect_attack_chains(df: pd.DataFrame, window_hours: int = 8) -> pd.DataFrame:
    data = df.copy().sort_values(["user_id", "timestamp"]).reset_index(drop=True)
    data["attack_chain_detected"] = 0
    data["attack_chain_stage"] = "none"
    data["correlation_multiplier"] = 1.0

    window = timedelta(hours=window_hours)

    for user_id, idxs in data.groupby("user_id").groups.items():
        user_df = data.loc[idxs]
        login_candidates = user_df[
            (user_df["event_type"].str.contains("login"))
            & ((user_df["anomaly_flag"] == 1) | (user_df["login_time_deviation"] > 3))
        ]

        for login_idx, login_row in login_candidates.iterrows():
            t0 = login_row["timestamp"]
            window_df = user_df[(user_df["timestamp"] >= t0) & (user_df["timestamp"] <= t0 + window)]

            has_escalation = (window_df["privilege_escalation_flag"] == 1).any()
            has_exfil = ((window_df["event_type"] == "data_download") & (window_df["data_volume_spike"] > 1.8)).any()

            if has_escalation and has_exfil:
                chain_idxs = window_df.index
                data.loc[chain_idxs, "attack_chain_detected"] = 1
                data.loc[login_idx, "attack_chain_stage"] = "initial_access"
                data.loc[window_df[window_df["privilege_escalation_flag"] == 1].index, "attack_chain_stage"] = "privilege_escalation"
                exfil_idxs = window_df[(window_df["event_type"] == "data_download") & (window_df["data_volume_spike"] > 1.8)].index
                data.loc[exfil_idxs, "attack_chain_stage"] = "exfiltration"
                data.loc[chain_idxs, "correlation_multiplier"] = 1.35

    return data
