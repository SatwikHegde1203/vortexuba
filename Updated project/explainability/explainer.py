from __future__ import annotations

import numpy as np
import pandas as pd


class ExplainabilityEngine:
    def __init__(self) -> None:
        self.shap_available = True

    def _fallback_explanations(self, df: pd.DataFrame, feature_cols: list[str]) -> pd.DataFrame:
        data = df.copy()
        zscores = (data[feature_cols] - data[feature_cols].mean()) / (data[feature_cols].std().replace(0, 1))

        texts: list[str] = []
        top_feats: list[str] = []

        for i in range(len(data)):
            row = zscores.iloc[i].abs().sort_values(ascending=False)
            top = row.head(3).index.tolist()
            top_feats.append(",".join(top))
            texts.append(f"High risk due to deviations in {', '.join(top)}")

        data["explanation_features"] = top_feats
        data["explanation_text"] = texts
        return data

    def explain(self, df: pd.DataFrame, model_artifacts: dict) -> pd.DataFrame:
        data = df.copy()
        feature_cols = model_artifacts["feature_cols"]

        try:
            import shap

            x_scaled = model_artifacts["scaler"].transform(data[feature_cols].fillna(0))
            model = model_artifacts["model"]
            explainer = shap.TreeExplainer(model)
            shap_values = explainer.shap_values(x_scaled)

            if isinstance(shap_values, list):
                shap_values = shap_values[0]

            top_feats: list[str] = []
            texts: list[str] = []
            abs_vals = np.abs(shap_values)

            for i in range(abs_vals.shape[0]):
                top_idx = np.argsort(abs_vals[i])[::-1][:3]
                feats = [feature_cols[j] for j in top_idx]
                top_feats.append(",".join(feats))
                texts.append(f"High risk due to abnormal {', '.join(feats)}")

            data["explanation_features"] = top_feats
            data["explanation_text"] = texts
            return data
        except Exception:
            self.shap_available = False
            return self._fallback_explanations(data, feature_cols)
