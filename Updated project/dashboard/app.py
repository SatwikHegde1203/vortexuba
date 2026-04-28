from __future__ import annotations

import sqlite3

import pandas as pd
import plotly.express as px
import streamlit as st

from dashboard.auth import ensure_auth_tables, init_session, require_login
from dashboard.common import (
    DB_PATH,
    MANUAL_USERS_CSV,
    attack_graph_3d,
    get_theme_tokens,
    inject_styles,
    kpi_card,
    load_data,
    load_manual_users,
    themed_bar_chart,
    themed_line_chart,
)


def ensure_manual_user_store() -> None:
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS manual_users (
                user_id TEXT PRIMARY KEY,
                full_name TEXT,
                role TEXT,
                department TEXT,
                email TEXT,
                manager TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def add_manual_user(user: dict[str, str]) -> tuple[bool, str]:
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute(
            "INSERT INTO manual_users(user_id, full_name, role, department, email, manager) VALUES (?, ?, ?, ?, ?, ?)",
            (user["user_id"], user["full_name"], user["role"], user["department"], user["email"], user["manager"]),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        return False, "User ID already exists."
    finally:
        conn.close()

    MANUAL_USERS_CSV.parent.mkdir(parents=True, exist_ok=True)
    row_df = pd.DataFrame([user])
    if MANUAL_USERS_CSV.exists():
        existing = pd.read_csv(MANUAL_USERS_CSV)
        existing = existing[existing["user_id"].astype(str) != user["user_id"]]
        pd.concat([existing, row_df], ignore_index=True).to_csv(MANUAL_USERS_CSV, index=False)
    else:
        row_df.to_csv(MANUAL_USERS_CSV, index=False)

    return True, "User added successfully."


def render_overall_dashboard(df: pd.DataFrame, theme: str) -> None:
    st.markdown(
        """
        <div class='title-wrap'>
            <h1 style='margin:0;'>Overall Threat Analytics Report</h1>
            <p style='margin:0.35rem 0 0 0;'>Enterprise-wide UEBA visibility with anomaly, peer, graph, and action intelligence.</p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    if df.empty:
        st.warning("No pipeline output found. Run `python main.py` first.")
        return

    with st.sidebar.expander("Overall Filters", expanded=True):
        user_search = st.text_input("Search User", placeholder="U145", key="overall_user_search")
        risk_levels = st.multiselect(
            "Risk Level",
            sorted(df["risk_level"].dropna().unique()),
            default=sorted(df["risk_level"].dropna().unique()),
            key="overall_risk_levels",
        )
        depts = st.multiselect(
            "Department",
            sorted(df["department"].dropna().unique()),
            default=sorted(df["department"].dropna().unique()),
            key="overall_departments",
        )
        roles = st.multiselect(
            "Role",
            sorted(df["role"].dropna().unique()),
            default=sorted(df["role"].dropna().unique()),
            key="overall_roles",
        )

    fdf = df[df["risk_level"].isin(risk_levels) & df["department"].isin(depts) & df["role"].isin(roles)]
    if user_search:
        fdf = fdf[fdf["user_id"].str.contains(user_search, case=False, na=False)]

    if fdf.empty:
        st.info("No records match current filters.")
        return

    c1, c2, c3 = st.columns(3)
    c1.markdown(kpi_card("Events", f"{len(fdf):,}"), unsafe_allow_html=True)
    c2.markdown(kpi_card("Action Required (>75)", f"{int((fdf['risk_score'] > 75).sum()):,}"), unsafe_allow_html=True)
    c3.markdown(kpi_card("Unique Users", f"{fdf['user_id'].nunique():,}"), unsafe_allow_html=True)

    st.subheader("Top Risky Users")
    top_users = fdf.groupby("user_id", as_index=False)["risk_score"].max().sort_values("risk_score", ascending=False).head(15)
    st.dataframe(top_users, use_container_width=True, hide_index=True)

    st.subheader("Action Queue")
    action_cols = [
        "timestamp",
        "user_id",
        "risk_score",
        "risk_level",
        "recommended_action",
        "action_status",
    ]
    queue = fdf[fdf["risk_score"] > 75][action_cols].sort_values("risk_score", ascending=False).head(200)
    st.dataframe(queue, use_container_width=True, hide_index=True)

    left, right = st.columns([1.25, 1])
    with left:
        st.subheader("Risk Timeline")
        timeline = fdf.groupby([pd.Grouper(key="timestamp", freq="6h")])["risk_score"].mean().reset_index()
        st.plotly_chart(themed_line_chart(timeline, theme=theme), use_container_width=True)

    with right:
        st.subheader("Feature Contribution")
        if "explanation_features" in fdf.columns:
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
                st.plotly_chart(themed_bar_chart(contrib, theme=theme), use_container_width=True)
            else:
                st.info("Feature contribution data unavailable.")
        else:
            st.info("Feature contribution data unavailable.")

    st.subheader("3D Attack Chain Visualization")
    fig = attack_graph_3d(fdf, theme=theme)
    if len(fig.data) == 0:
        st.info("No correlated attack chains under current filters.")
    else:
        st.plotly_chart(fig, use_container_width=True)


def render_user_investigation(df: pd.DataFrame, manual_users: pd.DataFrame, theme: str) -> None:
    st.markdown(
        """
        <div class='title-wrap'>
            <h1 style='margin:0;'>User Investigation Workspace</h1>
            <p style='margin:0.35rem 0 0 0;'>Focused per-user forensics, risk trajectory, suspicious events, and response context.</p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    if df.empty and manual_users.empty:
        st.warning("No telemetry or manual users available.")
        return

    users = set(df["user_id"].dropna().astype(str).tolist()) if not df.empty else set()
    if not manual_users.empty and "user_id" in manual_users.columns:
        users.update(manual_users["user_id"].dropna().astype(str).tolist())
    users = sorted(users)

    with st.sidebar.expander("Investigation Controls", expanded=True):
        search = st.text_input("Search User ID", placeholder="e.g., U145", key="investigation_search")
        filtered_users = [u for u in users if search.upper() in u.upper()] if search else users
        if not filtered_users:
            st.error("No users match search.")
            return
        selected_user = st.selectbox("Select User", filtered_users, key="investigation_select")

    udf = df[df["user_id"].astype(str) == selected_user].sort_values("timestamp") if not df.empty else pd.DataFrame()

    if udf.empty:
        st.warning("No telemetry records for selected user.")
        if not manual_users.empty and selected_user in set(manual_users["user_id"].astype(str)):
            profile = manual_users[manual_users["user_id"].astype(str) == selected_user].head(1)
            st.subheader("Manual User Profile")
            st.dataframe(profile, use_container_width=True, hide_index=True)
        return

    m1, m2, m3 = st.columns(3)
    m1.markdown(kpi_card("Max Risk", f"{udf['risk_score'].max():.2f}"), unsafe_allow_html=True)
    m2.markdown(kpi_card("Alerts >75", f"{int((udf['risk_score'] > 75).sum()):,}"), unsafe_allow_html=True)
    m3.markdown(kpi_card("Distinct Devices", f"{udf['device_id'].nunique():,}"), unsafe_allow_html=True)

    st.subheader("User Profile")
    st.dataframe(udf[["user_id", "role", "department"]].drop_duplicates().head(1), use_container_width=True, hide_index=True)

    st.subheader("User Risk Timeline")
    tdf = udf.groupby([pd.Grouper(key="timestamp", freq="6h")])["risk_score"].max().reset_index()
    fig = px.line(tdf, x="timestamp", y="risk_score", markers=True, title=f"{selected_user} Risk Trend")
    tokens = get_theme_tokens(theme)
    line_color = "#118ab2" if theme == "light" else "#7cc8ff"
    marker_color = "#ef476f" if theme == "light" else "#2ec4b6"
    fig.update_traces(line=dict(width=3, color=line_color), marker=dict(size=7, color=marker_color))
    fig.update_layout(
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor=tokens["plot_bg"],
        font=dict(color=tokens["text"]),
        xaxis=dict(gridcolor=tokens["grid"]),
        yaxis=dict(gridcolor=tokens["grid"]),
        transition=dict(duration=360, easing="cubic-in-out"),
    )
    st.plotly_chart(fig, use_container_width=True)

    st.subheader("Suspicious Activities")
    cols = ["timestamp", "event_type", "risk_score", "suspicious_activity_text", "explanation_text", "recommended_action", "action_status"]
    existing_cols = [c for c in cols if c in udf.columns]
    st.dataframe(udf[existing_cols].sort_values("risk_score", ascending=False).head(250), use_container_width=True, hide_index=True)

    st.subheader("Action Required Events")
    action_cols = ["timestamp", "risk_score", "risk_level", "recommended_action", "action_status", "attack_chain_stage"]
    action_cols = [c for c in action_cols if c in udf.columns]
    actions = udf[udf["risk_score"] > 75][action_cols]
    if actions.empty:
        st.info("No action-required events for this user.")
    else:
        st.dataframe(actions.sort_values("risk_score", ascending=False), use_container_width=True, hide_index=True)


def render_user_management() -> None:
    st.markdown(
        """
        <div class='title-wrap'>
            <h1 style='margin:0;'>User Management</h1>
            <p style='margin:0.35rem 0 0 0;'>Add employee users manually for onboarding and investigation readiness.</p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    with st.form("manual_user_form", clear_on_submit=True):
        c1, c2 = st.columns(2)
        with c1:
            user_id = st.text_input("User ID", placeholder="U201")
            full_name = st.text_input("Full Name")
            role = st.text_input("Role", placeholder="Engineer")
        with c2:
            department = st.text_input("Department", placeholder="Security")
            email = st.text_input("Email")
            manager = st.text_input("Manager")

        submitted = st.form_submit_button("Add User")

    if submitted:
        if not user_id.strip():
            st.error("User ID is required.")
        else:
            ok, msg = add_manual_user(
                {
                    "user_id": user_id.strip(),
                    "full_name": full_name.strip(),
                    "role": role.strip(),
                    "department": department.strip(),
                    "email": email.strip(),
                    "manager": manager.strip(),
                }
            )
            if ok:
                st.success(msg)
                load_manual_users.clear()
            else:
                st.error(msg)

    st.subheader("Registered Manual Users")
    users_df = load_manual_users()
    if users_df.empty:
        st.info("No manual users added yet.")
    else:
        st.dataframe(users_df.sort_values("created_at", ascending=False), use_container_width=True, hide_index=True)


def main() -> None:
    st.set_page_config(page_title="UEBA SOC Portal", layout="wide")

    ensure_auth_tables()
    ensure_manual_user_store()
    init_session()

    with st.sidebar:
        st.markdown("### Appearance")
        theme_label = st.radio(
            "Theme",
            ["Dark", "Light"],
            horizontal=True,
            index=0,
            key="theme_select",
            label_visibility="collapsed",
        )
    theme = theme_label.lower()
    inject_styles(theme)

    if not require_login():
        st.markdown(
            """
            <div class='title-wrap'>
                <h1 style='margin:0;'>UEBA SOC Portal</h1>
                <p style='margin:0.35rem 0 0 0;'>Secure login required for analytics and investigation pages.</p>
            </div>
            """,
            unsafe_allow_html=True,
        )
        st.info("Default admin credentials: username `admin`, password `ChangeMe@123`.")
        st.stop()

    with st.sidebar:
        st.markdown("---")
        st.markdown("### Navigation")
        section = st.radio(
            "Go to",
            ["Overall Analytics", "User Investigation", "User Management"],
            index=0,
            label_visibility="collapsed",
            key="section_nav",
        )

    df = load_data()
    manual_users = load_manual_users()

    if section == "Overall Analytics":
        render_overall_dashboard(df, theme)
    elif section == "User Investigation":
        render_user_investigation(df, manual_users, theme)
    else:
        render_user_management()


if __name__ == "__main__":
    main()
