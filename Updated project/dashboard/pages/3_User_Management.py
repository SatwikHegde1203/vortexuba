from __future__ import annotations

import sqlite3

import pandas as pd
import streamlit as st

from dashboard.auth import ensure_auth_tables, require_login
from dashboard.common import DB_PATH, MANUAL_USERS_CSV, inject_styles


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
        existing = existing[existing["user_id"] != user["user_id"]]
        pd.concat([existing, row_df], ignore_index=True).to_csv(MANUAL_USERS_CSV, index=False)
    else:
        row_df.to_csv(MANUAL_USERS_CSV, index=False)

    return True, "User added successfully."


def fetch_manual_users() -> pd.DataFrame:
    conn = sqlite3.connect(DB_PATH)
    try:
        return pd.read_sql_query("SELECT user_id, full_name, role, department, email, manager, created_at FROM manual_users ORDER BY created_at DESC", conn)
    finally:
        conn.close()


def main() -> None:
    st.set_page_config(page_title="User Management", layout="wide")
    inject_styles()
    ensure_auth_tables()
    ensure_manual_user_store()
    if not require_login():
        st.stop()

    st.markdown("<div class='title-wrap'><h1 style='margin:0;'>Manual User Management</h1></div>", unsafe_allow_html=True)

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
            st.error("User ID is required")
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
            else:
                st.error(msg)

    st.subheader("Registered Manual Users")
    users_df = fetch_manual_users()
    if users_df.empty:
        st.info("No manual users added yet.")
    else:
        st.dataframe(users_df, use_container_width=True, hide_index=True)


if __name__ == "__main__":
    main()
