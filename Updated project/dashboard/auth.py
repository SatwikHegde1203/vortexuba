from __future__ import annotations

import hashlib
import hmac
import os
import sqlite3
from pathlib import Path

import streamlit as st

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DB_PATH = PROJECT_ROOT / "data" / "insider_threat.db"


def _hash_password(password: str, salt: bytes | None = None) -> tuple[str, str]:
    salt = salt or os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return salt.hex(), digest.hex()


def _verify_password(password: str, salt_hex: str, digest_hex: str) -> bool:
    salt = bytes.fromhex(salt_hex)
    _, calc = _hash_password(password, salt=salt)
    return hmac.compare_digest(calc, digest_hex)


def ensure_auth_tables() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS dashboard_users (
                username TEXT PRIMARY KEY,
                salt TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        row = conn.execute("SELECT username FROM dashboard_users WHERE username = ?", ("admin",)).fetchone()
        if not row:
            default_pwd = os.environ.get("UEBA_DASHBOARD_ADMIN_PASSWORD", "ChangeMe@123")
            salt, digest = _hash_password(default_pwd)
            conn.execute(
                "INSERT INTO dashboard_users(username, salt, password_hash, role) VALUES(?, ?, ?, ?)",
                ("admin", salt, digest, "security_admin"),
            )
        conn.commit()
    finally:
        conn.close()


def authenticate(username: str, password: str) -> bool:
    conn = sqlite3.connect(DB_PATH)
    try:
        row = conn.execute(
            "SELECT salt, password_hash FROM dashboard_users WHERE username = ?",
            (username,),
        ).fetchone()
    finally:
        conn.close()

    if not row:
        return False
    return _verify_password(password, row[0], row[1])


def init_session() -> None:
    if "authenticated" not in st.session_state:
        st.session_state.authenticated = False
    if "username" not in st.session_state:
        st.session_state.username = ""


def login_form() -> None:
    st.subheader("Secure Login")
    with st.form("login_form", clear_on_submit=False):
        username = st.text_input("Username")
        password = st.text_input("Password", type="password")
        submitted = st.form_submit_button("Sign in")

    if submitted:
        if authenticate(username.strip(), password):
            st.session_state.authenticated = True
            st.session_state.username = username.strip()
            st.success("Login successful. Use sidebar to navigate pages.")
            st.rerun()
        else:
            st.error("Invalid credentials")


def require_login() -> bool:
    init_session()
    if st.session_state.authenticated:
        with st.sidebar:
            st.caption(f"Signed in as: {st.session_state.username}")
            if st.button("Logout"):
                st.session_state.authenticated = False
                st.session_state.username = ""
                st.rerun()
        return True

    login_form()
    return False
