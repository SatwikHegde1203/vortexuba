from __future__ import annotations

import numpy as np
import pandas as pd
from pyod.models.copod import COPOD


class AnomalyDetector:
    def __init__(self, threshold_quantile: float = 0.9):
        self.threshold_quantile = threshold_quantile

    def detect(self, df: pd.DataFrame, model_artifacts: dict) -> pd.DataFrame:
        data = df.copy()
        feature_cols = model_artifacts["feature_cols"]
        scaler = model_artifacts["scaler"]
        model = model_artifacts["model"]

        x = data[feature_cols].fillna(0)
        x_scaled = scaler.transform(x)

        # Isolation Forest: lower decision function means more anomalous.
        iso_raw = -model.decision_function(x_scaled)
        iso_score = (iso_raw - iso_raw.min()) / (iso_raw.max() - iso_raw.min() + 1e-9)

        pyod_model = COPOD()
        pyod_model.fit(x_scaled)
        pyod_raw = pyod_model.decision_scores_
        pyod_score = (pyod_raw - pyod_raw.min()) / (pyod_raw.max() - pyod_raw.min() + 1e-9)

        combined = 0.7 * iso_score + 0.3 * pyod_score
        threshold = float(np.quantile(combined, self.threshold_quantile))

        data["iso_anomaly_score"] = iso_score
        data["pyod_anomaly_score"] = pyod_score
        data["anomaly_score"] = combined
        data["anomaly_flag"] = (combined >= threshold).astype(int)
        data["anomaly_threshold"] = threshold
        return data
