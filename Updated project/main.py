from __future__ import annotations

import argparse
import json
import subprocess

from anomaly_engine.detector import AnomalyDetector
from baseline_model.user_baseline import UserBaselineModel
from correlation_engine.attack_correlation import detect_attack_chains
from correlation_engine.graph_anomaly import graph_based_anomaly
from data_loader.generator import generate_and_save
from data_loader.loader import load_logs, persist_logs_sqlite
from drift_detection.drift_monitor import detect_behavior_drift
from explainability.explainer import ExplainabilityEngine
from feature_engineering.features import build_features, model_features
from peer_analysis.peer_detector import compute_peer_deviation
from preprocessing.cleaner import preprocess_logs
from risk_engine.risk_scorer import assign_risk_levels, score_risk
from risk_engine.suspicious_activity import extract_suspicious_activities
from utils.db import write_table
from utils.evaluation import evaluate_detection
from utils.io import ensure_dirs, load_config


def apply_incident_actions(df):
    data = df.copy()
    high = data["risk_score"] > 75
    very_high = data["risk_score"] > 90

    data["action_required"] = high.astype(int)
    data["action_status"] = "No action"
    data.loc[high, "action_status"] = "Open - SOC triage"
    data.loc[very_high, "action_status"] = "Escalated - IR team"

    data["recommended_action"] = "Monitor activity"
    data.loc[high, "recommended_action"] = "Open SOC case, enforce step-up MFA, and monitor endpoint/network"
    data.loc[data["attack_chain_detected"] == 1, "recommended_action"] = (
        "Contain host, suspend privileged session, start insider threat investigation"
    )
    data.loc[very_high, "recommended_action"] = (
        "Immediate containment: disable account, isolate device, preserve forensic evidence"
    )
    return data


def run_pipeline(config_path: str = "config.yaml", launch_dashboard: bool = False) -> None:
    cfg = load_config(config_path)
    ensure_dirs(["data", cfg["models_dir"], "config"])

    df_raw = generate_and_save(
        path=cfg["data_path"],
        num_employees=cfg["num_employees"],
        num_days=cfg["num_days"],
        seed=cfg["random_seed"],
    )

    df_logs = load_logs(cfg["data_path"])
    persist_logs_sqlite(df_logs, cfg["sqlite_path"], table_name="raw_logs")

    df_clean, _ = preprocess_logs(df_logs)
    df_feat = build_features(df_clean)
    write_table(df_feat, cfg["sqlite_path"], "engineered_logs")

    feat_cols = model_features()
    baseline = UserBaselineModel(random_state=cfg["random_seed"])
    artifacts = baseline.train(df_feat, feat_cols, cfg["models_dir"])

    detector = AnomalyDetector(threshold_quantile=cfg["anomaly_threshold_quantile"])
    df_anom = detector.detect(df_feat, artifacts)

    df_peer = compute_peer_deviation(df_anom, feat_cols)
    df_risk = score_risk(df_peer, cfg)

    df_susp = extract_suspicious_activities(df_risk)
    df_chain = detect_attack_chains(df_susp, window_hours=cfg["correlation_window_hours"])
    df_graph = graph_based_anomaly(df_chain)

    # Fuse risk with graph and chain evidence.
    df_graph["risk_score"] = (
        df_graph["risk_score"] * df_graph["correlation_multiplier"] * (1 + 0.3 * df_graph["graph_anomaly_score"])
    ).clip(0, 100)
    df_graph = assign_risk_levels(df_graph, cfg["risk_levels"])

    df_drift, drift_found = detect_behavior_drift(df_graph)
    if drift_found:
        artifacts = baseline.train(df_drift, feat_cols, cfg["models_dir"])

    explainer = ExplainabilityEngine()
    df_final = explainer.explain(df_drift, artifacts)
    df_final = apply_incident_actions(df_final)

    metrics = evaluate_detection(df_final, out_dir="data")
    with open("data/evaluation_metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    write_table(df_final, cfg["sqlite_path"], "alerts")
    df_final.to_csv("data/final_alerts.csv", index=False)

    top = df_final.sort_values("risk_score", ascending=False).iloc[0]
    print("Example Alert")
    print(f"User: {top['user_id']}")
    print(f"Risk Score: {top['risk_score']:.2f}")
    print(f"Risk Level: {top['risk_level']}")
    print("Suspicious Activities:")
    print(top["suspicious_activity_text"])
    print("Explanation:")
    print(top["explanation_text"])
    print("Evaluation Metrics:", metrics)

    do_launch = launch_dashboard or cfg.get("launch_dashboard", False)
    if do_launch:
        subprocess.run(["streamlit", "run", "dashboard/app.py"], check=False)


def main() -> None:
    parser = argparse.ArgumentParser(description="Insider Threat Detection Using UEBA Prototype")
    parser.add_argument("--config", default="config.yaml", help="Path to config YAML")
    parser.add_argument("--launch-dashboard", action="store_true", help="Launch Streamlit dashboard after pipeline")
    args = parser.parse_args()
    run_pipeline(config_path=args.config, launch_dashboard=args.launch_dashboard)


if __name__ == "__main__":
    main()
