from __future__ import annotations

import pandas as pd

from utils.db import write_table


def load_logs(csv_path: str) -> pd.DataFrame:
    return pd.read_csv(csv_path)


def persist_logs_sqlite(df: pd.DataFrame, db_path: str, table_name: str = "raw_logs") -> None:
    write_table(df, db_path, table_name)
