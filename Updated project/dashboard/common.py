from __future__ import annotations

from pathlib import Path
import sqlite3

import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = PROJECT_ROOT / "data" / "final_alerts.csv"
DB_PATH = PROJECT_ROOT / "data" / "insider_threat.db"
MANUAL_USERS_CSV = PROJECT_ROOT / "data" / "manual_users.csv"


def get_theme_tokens(theme: str) -> dict[str, str]:
    if theme == "light":
        return {
            "bg": "radial-gradient(circle at 20% 8%, rgba(157, 221, 255, 0.32) 0%, transparent 36%), radial-gradient(circle at 90% 24%, rgba(130, 240, 214, 0.24) 0%, transparent 30%), linear-gradient(132deg, #f7fbff 0%, #ebf4ff 48%, #f2f8ff 100%)",
            "text": "#0f2236",
            "text_soft": "#2f4b63",
            "muted": "#557792",
            "card": "rgba(255, 255, 255, 0.86)",
            "card_border": "rgba(17, 45, 73, 0.16)",
            "title_bg": "linear-gradient(130deg, rgba(14, 165, 166, 0.20), rgba(59, 130, 246, 0.18))",
            "sidebar": "linear-gradient(180deg, rgba(236, 245, 255, 0.98), rgba(227, 239, 252, 0.98))",
            "accent": "#0ea5a6",
            "accent2": "#3b82f6",
            "plot_bg": "rgba(234, 244, 254, 0.84)",
            "grid": "rgba(16, 43, 72, 0.16)",
            "input_bg": "#ffffff",
            "input_text": "#10273e",
            "shadow": "rgba(21, 56, 87, 0.20)",
            "shadow_soft": "rgba(21, 56, 87, 0.12)",
            "selected_bg": "rgba(14, 165, 166, 0.14)",
            "selected_border": "rgba(14, 165, 166, 0.45)",
            "header_bg": "rgba(245, 251, 255, 0.72)",
        }

    return {
        "bg": "radial-gradient(circle at 16% 8%, rgba(72, 142, 196, 0.35) 0%, transparent 34%), radial-gradient(circle at 86% 22%, rgba(44, 196, 182, 0.22) 0%, transparent 30%), linear-gradient(124deg, #040712 0%, #081524 46%, #0b1d31 100%)",
        "text": "#e8f3ff",
        "text_soft": "#c1d8ec",
        "muted": "#93b2cb",
        "card": "rgba(10, 24, 40, 0.60)",
        "card_border": "rgba(168, 211, 246, 0.22)",
        "title_bg": "linear-gradient(130deg, rgba(46, 196, 182, 0.16), rgba(74, 144, 226, 0.16))",
        "sidebar": "linear-gradient(180deg, rgba(8, 17, 30, 0.97), rgba(10, 25, 40, 0.97))",
        "accent": "#2ec4b6",
        "accent2": "#7cc8ff",
        "plot_bg": "rgba(5, 15, 27, 0.60)",
        "grid": "rgba(179, 219, 247, 0.11)",
        "input_bg": "rgba(10, 26, 43, 0.90)",
        "input_text": "#e8f3ff",
        "shadow": "rgba(0, 0, 0, 0.44)",
        "shadow_soft": "rgba(0, 0, 0, 0.26)",
        "selected_bg": "rgba(46, 196, 182, 0.15)",
        "selected_border": "rgba(46, 196, 182, 0.46)",
        "header_bg": "rgba(6, 16, 28, 0.66)",
    }


def inject_styles(theme: str = "dark") -> None:
    t = get_theme_tokens(theme)
    st.markdown(
        f"""
        <style>
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=Sora:wght@500;700&display=swap');

        :root {{
            --bg: {t['bg']};
            --text: {t['text']};
            --text-soft: {t['text_soft']};
            --muted: {t['muted']};
            --card: {t['card']};
            --card-border: {t['card_border']};
            --title-bg: {t['title_bg']};
            --sidebar: {t['sidebar']};
            --accent: {t['accent']};
            --accent2: {t['accent2']};
            --plot-bg: {t['plot_bg']};
            --grid: {t['grid']};
            --input-bg: {t['input_bg']};
            --input-text: {t['input_text']};
            --shadow: {t['shadow']};
            --shadow-soft: {t['shadow_soft']};
            --selected-bg: {t['selected_bg']};
            --selected-border: {t['selected_border']};
            --header-bg: {t['header_bg']};
        }}

        .stApp {{
            background: var(--bg);
            color: var(--text);
            font-family: 'Space Grotesk', sans-serif;
            transition: background 260ms ease, color 260ms ease;
            animation: pageLoad 0.45s ease;
            position: relative;
            overflow-x: hidden;
            isolation: isolate;
        }}

        @keyframes pageLoad {{
            from {{ opacity: 0.2; transform: translateY(8px); }}
            to {{ opacity: 1; transform: translateY(0); }}
        }}

        .stApp::before,
        .stApp::after {{
            content: "";
            position: fixed;
            width: 36rem;
            height: 36rem;
            border-radius: 50%;
            z-index: 0;
            pointer-events: none;
            filter: blur(36px);
            opacity: 0.42;
            animation: orbitalDrift 18s ease-in-out infinite alternate;
        }}

        .stApp::before {{
            top: -12rem;
            left: -10rem;
            background: radial-gradient(circle, color-mix(in srgb, var(--accent) 48%, transparent) 0%, transparent 70%);
        }}

        .stApp::after {{
            right: -10rem;
            bottom: -14rem;
            background: radial-gradient(circle, color-mix(in srgb, var(--accent2) 42%, transparent) 0%, transparent 72%);
            animation-duration: 22s;
        }}

        @keyframes orbitalDrift {{
            0% {{ transform: translate(0, 0) scale(1); }}
            50% {{ transform: translate(2rem, -1rem) scale(1.08); }}
            100% {{ transform: translate(-1rem, 2rem) scale(0.98); }}
        }}

        [data-testid="stAppViewContainer"] {{
            position: relative;
            z-index: 1;
        }}

        [data-testid="stHeader"] {{
            background: var(--header-bg);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            border-bottom: 1px solid var(--card-border);
        }}

        [data-testid="stToolbar"] {{
            right: 0.65rem;
            top: 0.32rem;
        }}

        [data-testid="stAppViewContainer"] .main .block-container {{
            padding-top: 5.4rem !important;
            padding-bottom: 1.4rem;
            animation: containerIn 0.5s ease;
        }}

        @media (max-width: 900px) {{
            [data-testid="stAppViewContainer"] .main .block-container {{
                padding-top: 5.9rem !important;
            }}
        }}

        @keyframes containerIn {{
            from {{ opacity: 0; transform: translateY(10px); }}
            to {{ opacity: 1; transform: translateY(0); }}
        }}

        h1, h2, h3, h4, h5, h6 {{
            color: var(--text) !important;
            letter-spacing: 0.22px;
            text-wrap: balance;
        }}

        p, li, label, span, small {{
            color: var(--text-soft) !important;
        }}

        strong {{
            color: var(--text) !important;
        }}

        [data-testid="stSidebar"] {{
            background: var(--sidebar);
            border-right: 1px solid var(--card-border);
            box-shadow: 8px 0 26px var(--shadow-soft);
        }}

        [data-testid="stSidebar"] * {{
            color: var(--text) !important;
        }}

        [data-testid="stSidebar"] [data-testid="stVerticalBlock"] {{
            gap: 0.72rem;
        }}

        .title-wrap {{
            position: relative;
            padding: 1rem 1.2rem;
            border-radius: 20px;
            background: var(--title-bg);
            border: 1px solid var(--card-border);
            box-shadow: 0 14px 30px var(--shadow-soft), inset 0 1px 0 rgba(255,255,255,0.18);
            transition: transform 0.26s ease, box-shadow 0.26s ease, border-color 0.26s ease;
            transform-style: preserve-3d;
            overflow: hidden;
            animation: titleIn 0.55s cubic-bezier(.2,.85,.2,1);
        }}

        .title-wrap::after {{
            content: "";
            position: absolute;
            inset: -30% 60% auto -30%;
            height: 220px;
            background: linear-gradient(120deg, transparent 0%, rgba(255,255,255,0.20) 48%, transparent 100%);
            transform: rotate(22deg);
            animation: sweep 7s ease-in-out infinite;
            pointer-events: none;
        }}

        .title-wrap::before {{
            content: "";
            position: absolute;
            inset: auto -4rem -5rem auto;
            width: 14rem;
            height: 14rem;
            background: radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--accent2) 22%, transparent), transparent 70%);
            pointer-events: none;
        }}

        @keyframes titleIn {{
            from {{ opacity: 0; transform: translateY(12px) rotateX(4deg); }}
            to {{ opacity: 1; transform: translateY(0) rotateX(0deg); }}
        }}

        @keyframes sweep {{
            0% {{ transform: translateX(-120%) rotate(22deg); opacity: 0.0; }}
            20% {{ opacity: 0.8; }}
            55% {{ transform: translateX(210%) rotate(22deg); opacity: 0.0; }}
            100% {{ transform: translateX(210%) rotate(22deg); opacity: 0.0; }}
        }}

        .title-wrap:hover {{
            transform: translateY(-3px) rotateX(1.3deg) rotateY(-0.4deg);
            border-color: var(--selected-border);
            box-shadow: 0 20px 36px var(--shadow);
        }}

        .kpi-card {{
            position: relative;
            padding: 0.95rem 1rem 1rem 1rem;
            border-radius: 16px;
            background: var(--card);
            border: 1px solid var(--card-border);
            box-shadow: inset 0 1px 0 rgba(255,255,255,0.14), 0 10px 20px var(--shadow-soft), inset 0 -1px 0 rgba(255,255,255,0.04);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            transition: transform 0.24s ease, box-shadow 0.24s ease, border-color 0.24s ease, background 0.24s ease;
            transform-style: preserve-3d;
            overflow: hidden;
            animation: cardIn 0.46s cubic-bezier(.2,.82,.2,1);
        }}

        .kpi-card::before {{
            content: "";
            position: absolute;
            left: 0;
            top: 0;
            height: 3px;
            width: 100%;
            background: linear-gradient(90deg, var(--accent), var(--accent2));
        }}

        .kpi-card::after {{
            content: "";
            position: absolute;
            inset: auto -20% -65% auto;
            width: 10rem;
            height: 10rem;
            border-radius: 50%;
            background: radial-gradient(circle, color-mix(in srgb, var(--accent2) 24%, transparent), transparent 70%);
            pointer-events: none;
        }}

        @keyframes cardIn {{
            from {{ opacity: 0; transform: translateY(12px) scale(0.985); }}
            to {{ opacity: 1; transform: translateY(0) scale(1); }}
        }}

        .kpi-card:hover {{
            transform: translateY(-5px) rotateX(1deg) rotateY(-1deg);
            box-shadow: 0 18px 30px var(--shadow);
            border-color: var(--selected-border);
        }}

        .kpi-label {{ color: var(--muted) !important; font-size: 0.84rem; }}
        .kpi-value {{ color: var(--text) !important; font-family: 'Sora', sans-serif; font-size: 1.62rem; font-weight: 700; line-height: 1.1; }}

        [data-testid="stPlotlyChart"],
        [data-testid="stDataFrame"],
        [data-testid="stExpander"] {{
            border-radius: 14px;
            border: 1px solid var(--card-border);
            box-shadow: 0 10px 22px var(--shadow-soft);
            background: var(--card);
            overflow: hidden;
            transition: transform 0.24s ease, box-shadow 0.24s ease, border-color 0.24s ease;
            animation: frameIn 0.5s ease;
        }}

        @keyframes frameIn {{
            from {{ opacity: 0; transform: translateY(10px); }}
            to {{ opacity: 1; transform: translateY(0); }}
        }}

        [data-testid="stPlotlyChart"]:hover,
        [data-testid="stDataFrame"]:hover,
        [data-testid="stExpander"]:hover {{
            transform: translateY(-2px);
            box-shadow: 0 16px 28px var(--shadow);
            border-color: var(--selected-border);
        }}

        .stButton > button,
        [data-testid="stFormSubmitButton"] > button,
        button[kind="primary"],
        button[kind="secondary"] {{
            border-radius: 10px !important;
            border: 1px solid var(--card-border) !important;
            background: linear-gradient(145deg, var(--input-bg), var(--card)) !important;
            color: var(--input-text) !important;
            transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease !important;
            box-shadow: 0 6px 12px var(--shadow-soft);
            letter-spacing: 0.2px;
            font-weight: 600;
        }}

        .stButton > button:hover,
        [data-testid="stFormSubmitButton"] > button:hover,
        button[kind="primary"]:hover,
        button[kind="secondary"]:hover {{
            transform: translateY(-1px);
            border-color: var(--selected-border) !important;
            box-shadow: 0 10px 18px var(--shadow);
        }}

        .stButton > button:active,
        [data-testid="stFormSubmitButton"] > button:active,
        button[kind="primary"]:active,
        button[kind="secondary"]:active {{
            transform: translateY(0);
            box-shadow: 0 4px 8px var(--shadow-soft);
        }}

        [data-baseweb="input"] > div,
        [data-baseweb="select"] > div,
        [data-baseweb="textarea"] > div {{
            background: var(--input-bg) !important;
            border: 1px solid var(--card-border) !important;
            box-shadow: none !important;
            transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease !important;
        }}

        [data-baseweb="input"] > div:hover,
        [data-baseweb="select"] > div:hover,
        [data-baseweb="textarea"] > div:hover {{
            transform: translateY(-1px);
            border-color: var(--selected-border) !important;
            box-shadow: 0 8px 14px var(--shadow-soft) !important;
        }}

        [data-baseweb="input"] > div:focus-within,
        [data-baseweb="select"] > div:focus-within,
        [data-baseweb="textarea"] > div:focus-within {{
            border-color: var(--accent) !important;
            box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 20%, transparent), 0 8px 14px var(--shadow-soft) !important;
            transform: translateY(-1px);
        }}

        input, textarea {{
            color: var(--input-text) !important;
            caret-color: var(--accent) !important;
        }}

        input::placeholder, textarea::placeholder {{
            color: var(--muted) !important;
        }}

        div[role="listbox"] {{
            background: var(--input-bg) !important;
            border: 1px solid var(--card-border) !important;
            color: var(--input-text) !important;
        }}

        div[role="option"] {{
            color: var(--input-text) !important;
        }}

        div[role="option"][aria-selected="true"] {{
            background: var(--selected-bg) !important;
        }}

        [data-baseweb="popover"] {{
            border-radius: 12px !important;
            border: 1px solid var(--card-border) !important;
            box-shadow: 0 12px 20px var(--shadow) !important;
            overflow: hidden;
        }}

        [data-testid="stRadio"] label {{
            border-radius: 10px;
            transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease;
            border: 1px solid transparent;
            padding: 0.2rem 0.35rem;
        }}

        [data-testid="stRadio"] label:hover {{
            transform: translateX(2px);
            background: var(--selected-bg);
            border-color: var(--selected-border);
        }}

        [data-testid="stForm"] {{
            border-radius: 16px;
            border: 1px solid var(--card-border);
            background: var(--card);
            padding: 0.8rem 0.9rem;
            box-shadow: 0 10px 20px var(--shadow-soft);
        }}

        [data-testid="stAlert"] {{
            border-radius: 12px;
            border: 1px solid var(--card-border);
        }}

        @media (prefers-reduced-motion: reduce) {{
            * {{ animation: none !important; transition: none !important; }}
        }}
        </style>
        """,
        unsafe_allow_html=True,
    )


@st.cache_data
def load_data() -> pd.DataFrame:
    if not DATA_PATH.exists():
        return pd.DataFrame()
    df = pd.read_csv(DATA_PATH)
    df["timestamp"] = pd.to_datetime(df["timestamp"])
    defaults = {
        "action_required": 0,
        "action_status": "No action",
        "recommended_action": "Monitor activity",
    }
    for col, val in defaults.items():
        if col not in df.columns:
            df[col] = val
    return df


@st.cache_data
def load_manual_users() -> pd.DataFrame:
    if DB_PATH.exists():
        conn = sqlite3.connect(DB_PATH)
        try:
            return pd.read_sql_query(
                "SELECT user_id, full_name, role, department, email, manager, created_at FROM manual_users",
                conn,
            )
        except Exception:
            return pd.DataFrame()
        finally:
            conn.close()

    if MANUAL_USERS_CSV.exists():
        return pd.read_csv(MANUAL_USERS_CSV)
    return pd.DataFrame()


def kpi_card(label: str, value: str) -> str:
    return f"""
    <div class='kpi-card'>
        <div class='kpi-label'>{label}</div>
        <div class='kpi-value'>{value}</div>
    </div>
    """


def themed_line_chart(timeline: pd.DataFrame, theme: str = "dark") -> go.Figure:
    t = get_theme_tokens(theme)

    fig = px.line(timeline, x="timestamp", y="risk_score", title="Average Risk Over Time", markers=True)
    fig.update_traces(
        line=dict(width=3, color=t["accent2"]),
        marker=dict(size=7, color=t["accent"], line=dict(width=1, color=t["card_border"])),
    )
    fig.update_layout(
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor=t["plot_bg"],
        font=dict(color=t["text"]),
        title=dict(font=dict(color=t["text"], size=18)),
        xaxis=dict(gridcolor=t["grid"], tickfont=dict(color=t["text_soft"]), title=""),
        yaxis=dict(gridcolor=t["grid"], tickfont=dict(color=t["text_soft"]), title="Risk Score"),
        margin=dict(l=30, r=20, t=46, b=25),
        hoverlabel=dict(bgcolor=t["input_bg"], font=dict(color=t["input_text"])),
        transition=dict(duration=420, easing="cubic-in-out"),
    )
    return fig


def themed_bar_chart(contrib: pd.DataFrame, theme: str = "dark") -> go.Figure:
    t = get_theme_tokens(theme)
    scale = [[0.0, t["accent"]], [1.0, t["accent2"]]]

    fig = px.bar(contrib, x="feature", y="count", title="Most Cited Risk Drivers", color="count", color_continuous_scale=scale)
    fig.update_layout(
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor=t["plot_bg"],
        font=dict(color=t["text"]),
        title=dict(font=dict(color=t["text"], size=18)),
        xaxis=dict(gridcolor=t["grid"], tickfont=dict(color=t["text_soft"]), title=""),
        yaxis=dict(gridcolor=t["grid"], tickfont=dict(color=t["text_soft"]), title="Frequency"),
        margin=dict(l=30, r=20, t=46, b=25),
        coloraxis_showscale=False,
        hoverlabel=dict(bgcolor=t["input_bg"], font=dict(color=t["input_text"])),
        transition=dict(duration=420, easing="cubic-in-out"),
    )
    return fig


def attack_graph_3d(df: pd.DataFrame, theme: str = "dark") -> go.Figure:
    t = get_theme_tokens(theme)
    chain = df[df["attack_chain_detected"] == 1].copy()
    if chain.empty:
        return go.Figure()

    top_users = (
        chain.groupby("user_id", as_index=False)
        .agg(chain_events=("attack_chain_detected", "sum"), risk=("risk_score", "max"))
        .sort_values(["risk", "chain_events"], ascending=False)
        .head(20)
    )
    chain = chain[chain["user_id"].isin(top_users["user_id"])]

    weights = (
        chain[chain["attack_chain_stage"] != "none"]
        .groupby(["user_id", "attack_chain_stage"], as_index=False)
        .size()
        .rename(columns={"size": "weight"})
    )
    if weights.empty:
        return go.Figure()

    stages = ["initial_access", "privilege_escalation", "exfiltration"]
    stage_x = {"initial_access": -1.5, "privilege_escalation": 0.0, "exfiltration": 1.5}
    stage_y = {"initial_access": 0.8, "privilege_escalation": -0.2, "exfiltration": 0.9}
    stage_z = {"initial_access": 0.2, "privilege_escalation": 0.9, "exfiltration": 1.8}

    users = top_users["user_id"].tolist()
    angle = np.linspace(0, 2 * np.pi, len(users), endpoint=False)
    user_pos = {u: (2.6 * np.cos(a), 2.2 * np.sin(a), 0.2 + 0.5 * np.sin(a * 2)) for u, a in zip(users, angle)}

    edge_x, edge_y, edge_z = [], [], []
    for _, row in weights.iterrows():
        ux, uy, uz = user_pos[row["user_id"]]
        sx, sy, sz = stage_x[row["attack_chain_stage"]], stage_y[row["attack_chain_stage"]], stage_z[row["attack_chain_stage"]]
        edge_x.extend([ux, sx, None])
        edge_y.extend([uy, sy, None])
        edge_z.extend([uz, sz, None])

    node_x, node_y, node_z, node_text, node_size, node_color = [], [], [], [], [], []
    for _, row in top_users.iterrows():
        x, y, z = user_pos[row["user_id"]]
        node_x.append(x)
        node_y.append(y)
        node_z.append(z)
        node_text.append(f"{row['user_id']}<br>Risk: {row['risk']:.1f}")
        node_size.append(9 + (row["risk"] / 100) * 16)
        node_color.append(row["risk"])

    for s in stages:
        node_x.append(stage_x[s])
        node_y.append(stage_y[s])
        node_z.append(stage_z[s])
        node_text.append(s)
        node_size.append(24)
        node_color.append(100)

    fig = go.Figure()
    edge_color = "rgba(14, 44, 76, 0.34)" if theme == "light" else "rgba(138, 203, 246, 0.40)"
    fig.add_trace(
        go.Scatter3d(
            x=edge_x,
            y=edge_y,
            z=edge_z,
            mode="lines",
            line=dict(color=edge_color, width=3),
            hoverinfo="skip",
        )
    )

    colorscale = [[0.0, t["accent"]], [0.55, t["accent2"]], [1.0, "#fb7185" if theme == "light" else "#f4a261"]]
    fig.add_trace(
        go.Scatter3d(
            x=node_x,
            y=node_y,
            z=node_z,
            mode="markers+text",
            text=[txt.split("<br>")[0] for txt in node_text],
            textposition="top center",
            hovertext=node_text,
            hoverinfo="text",
            marker=dict(size=node_size, color=node_color, colorscale=colorscale, opacity=0.95, line=dict(color=t["card_border"], width=1)),
            showlegend=False,
        )
    )

    fig.update_layout(
        title="3D Multi-Stage Attack Chain",
        margin=dict(l=0, r=0, t=46, b=0),
        paper_bgcolor="rgba(0,0,0,0)",
        font=dict(color=t["text"]),
        scene=dict(
            bgcolor="rgba(0,0,0,0)",
            xaxis=dict(showgrid=False, showticklabels=False),
            yaxis=dict(showgrid=False, showticklabels=False),
            zaxis=dict(showgrid=False, showticklabels=False),
            camera=dict(eye=dict(x=1.65, y=1.12, z=0.94)),
        ),
        transition=dict(duration=460, easing="cubic-in-out"),
    )
    return fig
