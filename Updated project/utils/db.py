from __future__ import annotations

import json
import sqlite3

import pandas as pd


def write_table(df: pd.DataFrame, db_path: str, table_name: str, if_exists: str = "replace") -> None:
    data = df.copy()
    for col in data.columns:
        if data[col].dtype == "object":
            data[col] = data[col].apply(
                lambda v: json.dumps(v) if isinstance(v, (list, dict, tuple)) else v
            )

    conn = sqlite3.connect(db_path)
    try:
        data.to_sql(table_name, conn, if_exists=if_exists, index=False)
    finally:
        conn.close()


def read_table(db_path: str, table_name: str) -> pd.DataFrame:
    conn = sqlite3.connect(db_path)
    try:
        return pd.read_sql_query(f"SELECT * FROM {table_name}", conn)
    finally:
        conn.close()
