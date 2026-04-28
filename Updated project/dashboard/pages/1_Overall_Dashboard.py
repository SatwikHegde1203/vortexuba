from __future__ import annotations

import pandas as pd
import streamlit as st

from dashboard.auth import ensure_auth_tables, require_login
from dashboard.common import attack_graph_3d, inject_styles, kpi_card, load_data, themed_bar_chart, themed_line_chart


def main() -> None:
    st.set_page_config(page_title="Overall Dashboard", layout="wide")
    inject_styles()
    ensure_auth_tables()
    if not require_login():
        st.stop()

    st.markdown("<div class='title-wrap'><h1 style='margin:0;'>Overall Threat Dashboard</h1></div>", unsafe_allow_html=True)

    df = load_data()
    if df.empty:
        st.warning("No pipeline output found. Run main.py first.")
        return

    st.sidebar.subheader("Filters")
    user_search = st.sidebar.text_input("Search User", placeholder="U145")
    risk_levels = st.sidebar.multiselect("Risk Level", sorted(df["risk_level"].dropna().unique()), default=sorted(df["risk_level"].dropna().unique()))
    depts = st.sidebar.multiselect("Department", sorted(df["department"].dropna().unique()), default=sorted(df["department"].dropna().unique()))
    roles = st.sidebar.multiselect("Role", sorted(df["role"].dropna().unique()), default=sorted(df["role"].dropna().unique()))

    fdf = df[df["risk_level"].isin(risk_levels) & df["department"].isin(depts) & df["role"].isin(roles)]
    if user_search:
        fdf = fdf[fdf["user_id"].str.contains(user_search, case=False, na=False)]

    c1, c2, c3 = st.columns(3)
    c1.markdown(kpi_card("Events", f"{len(fdf):,}"), unsafe_allow_html=True)
    c2.markdown(kpi_card("Critical Alerts", f"{int((fdf['risk_score'] > 75).sum()):,}"), unsafe_allow_html=True)
    c3.markdown(kpi_card("Unique Users", f"{fdf['user_id'].nunique():,}"), unsafe_allow_html=True)

    st.subheader("Top Risky Users")
    top_users = fdf.groupby("user_id", as_index=False)["risk_score"].max().sort_values("risk_score", ascending=False).head(15)
    st.dataframe(top_users, use_container_width=True, hide_index=True)

    st.subheader("Action Queue (Risk > 75)")
    action_cols = [
        "timestamp",
        "user_id",
        "risk_score",
        "risk_level",
        "action_required",
        "recommended_action",
        "action_status",
    ]
    queue = fdf[fdf["risk_score"] > 75][action_cols].sort_values("risk_score", ascending=False).head(200)
    st.dataframe(queue, use_container_width=True, hide_index=True)

    left, right = st.columns([1.2, 1])
    with left:
        st.subheader("Risk Timeline")
        timeline = fdf.groupby([pd.Grouper(key="timestamp", freq="6h")])["risk_score"].mean().reset_index()
        st.plotly_chart(themed_line_chart(timeline), use_container_width=True)

    with right:
        st.subheader("Feature Contribution")
        contrib = (
            fdf["explanation_features"].fillna("")
            .str.split(",")
            .explode()
            .str.strip()
            .replace("", pd.NA)
            .dropna()
            .value_counts()
            .head(10)
            .reset_index()
        )
        if not contrib.empty:
            contrib.columns = ["feature", "count"]
            st.plotly_chart(themed_bar_chart(contrib), use_container_width=True)

    st.subheader("3D Attack Chain")
    fig = attack_graph_3d(fdf)
    if len(fig.data) == 0:
        st.info("No correlated attack chains under current filters.")
    else:
        st.plotly_chart(fig, use_container_width=True)


if __name__ == "__main__":
    main()
