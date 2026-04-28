from __future__ import annotations

import networkx as nx
import pandas as pd


def graph_based_anomaly(df: pd.DataFrame) -> pd.DataFrame:
    data = df.copy()
    g = nx.Graph()

    edge_counts: dict[tuple[str, str], int] = {}

    for _, row in data.iterrows():
        u = f"user:{row['user_id']}"
        f = f"file:{row['file_name']}"
        d = f"device:{row['device_id']}"
        ip = f"ip:{row['ip_address']}"

        for a, b in [(u, f), (u, d), (u, ip)]:
            g.add_node(a)
            g.add_node(b)
            g.add_edge(a, b)
            key = tuple(sorted((a, b)))
            edge_counts[key] = edge_counts.get(key, 0) + 1

    scores = []
    for _, row in data.iterrows():
        u = f"user:{row['user_id']}"
        f = f"file:{row['file_name']}"
        d = f"device:{row['device_id']}"
        ip = f"ip:{row['ip_address']}"

        keys = [tuple(sorted((u, f))), tuple(sorted((u, d))), tuple(sorted((u, ip)))]
        rarity = sum(1.0 / edge_counts.get(k, 1) for k in keys) / 3.0
        degree_penalty = 1.0 / max(1, g.degree(u))
        scores.append(rarity + degree_penalty)

    data["graph_anomaly_score"] = scores
    max_score = data["graph_anomaly_score"].max() + 1e-9
    data["graph_anomaly_score"] = data["graph_anomaly_score"] / max_score
    return data
