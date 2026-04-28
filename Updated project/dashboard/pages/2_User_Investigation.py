from __future__ import annotations

import pandas as pd
import plotly.express as px
import streamlit as st

from dashboard.auth import ensure_auth_tables, require_login
from dashboard.common import inject_styles, load_data, load_manual_users


def main() -> None:
    st.set_page_config(page_title="User Investigation", layout="wide")
    inject_styles()
    ensure_auth_tables()
    if not require_login():
        st.stop()

    st.markdown("<div class='title-wrap'><h1 style='margin:0;'>Individual User Investigation</h1></div>", unsafe_allow_html=True)

    df = load_data()
    manual_users = load_manual_users()
    if df.empty and manual_users.empty:
        st.warning("No pipeline output found and no manual users exist. Run main.py or add users manually.")
        return

    users = set(df["user_id"].dropna().unique().tolist()) if not df.empty else set()
    if not manual_users.empty and "user_id" in manual_users.columns:
        users.update(manual_users["user_id"].dropna().astype(str).tolist())
    users = sorted(users)
    search = st.sidebar.text_input("Search User ID", placeholder="e.g., U145")
    filtered_users = [u for u in users if search.upper() in u.upper()] if search else users

    if not filtered_users:
        st.error("No users match search.")
        return

    selected_user = st.sidebar.selectbox("Select User", filtered_users)
    udf = df[df["user_id"] == selected_user].sort_values("timestamp") if not df.empty else pd.DataFrame()

    if udf.empty:
        st.warning("No telemetry records for selected user.")
        if not manual_users.empty and selected_user in set(manual_users["user_id"].astype(str)):
            profile = manual_users[manual_users["user_id"].astype(str) == selected_user].head(1)
            st.subheader("Manual User Profile")
            st.dataframe(profile, hide_index=True, use_container_width=True)
        return

    m1, m2, m3 = st.columns(3)
    m1.metric("Max Risk", f"{udf['risk_score'].max():.2f}")
    m2.metric("Alerts >75", int((udf["risk_score"] > 75).sum()))
    m3.metric("Distinct Devices", udf["device_id"].nunique())

    st.subheader("User Profile")
    profile_cols = ["user_id", "role", "department"]
    st.dataframe(udf[profile_cols].drop_duplicates().head(1), hide_index=True, use_container_width=True)

    st.subheader("User Risk Timeline")
    tdf = udf.groupby([pd.Grouper(key="timestamp", freq="6h")])["risk_score"].max().reset_index()
    fig = px.line(tdf, x="timestamp", y="risk_score", markers=True, title=f"{selected_user} Risk Trend")
    fig.update_layout(paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(5,14,27,0.45)")
    st.plotly_chart(fig, use_container_width=True)

    st.subheader("Suspicious Activities")
    susp = udf[["timestamp", "event_type", "risk_score", "suspicious_activity_text", "explanation_text", "recommended_action", "action_status"]]
    st.dataframe(susp.sort_values("risk_score", ascending=False).head(200), use_container_width=True, hide_index=True)

    st.subheader("Action Required Events (Risk > 75)")
    actions = udf[udf["risk_score"] > 75][
        ["timestamp", "risk_score", "risk_level", "recommended_action", "action_status", "attack_chain_stage"]
    ]
    if actions.empty:
        st.info("No action-required events for this user.")
    else:
        st.dataframe(actions.sort_values("risk_score", ascending=False), use_container_width=True, hide_index=True)


if __name__ == "__main__":
    main()
