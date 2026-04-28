from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta

import numpy as np
import pandas as pd
from faker import Faker


@dataclass
class DataGeneratorConfig:
    num_employees: int = 200
    num_days: int = 30
    seed: int = 42


class SyntheticLogGenerator:
    def __init__(self, cfg: DataGeneratorConfig):
        self.cfg = cfg
        self.fake = Faker()
        Faker.seed(cfg.seed)
        self.rng = np.random.default_rng(cfg.seed)

        self.roles = ["Intern", "Analyst", "Engineer", "Manager", "Admin"]
        self.departments = ["Finance", "IT", "HR", "Security", "Operations"]
        self.event_types = [
            "login_success",
            "login_failed",
            "file_access",
            "data_download",
            "privilege_change",
        ]
        self.sensitivity = ["low", "medium", "high", "critical"]

    def _employee_frame(self) -> pd.DataFrame:
        users = [f"U{idx:03d}" for idx in range(1, self.cfg.num_employees + 1)]
        roles = self.rng.choice(self.roles, size=self.cfg.num_employees, p=[0.15, 0.35, 0.3, 0.15, 0.05])
        depts = self.rng.choice(self.departments, size=self.cfg.num_employees)
        return pd.DataFrame({"user_id": users, "role": roles, "department": depts})

    def generate(self) -> pd.DataFrame:
        employees = self._employee_frame()
        start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=self.cfg.num_days)
        rows: list[dict] = []

        for _, emp in employees.iterrows():
            known_devices = [f"D-{self.rng.integers(1000, 9999)}" for _ in range(self.rng.integers(1, 3))]
            known_ips = [f"10.{self.rng.integers(0,255)}.{self.rng.integers(0,255)}.{self.rng.integers(1,254)}" for _ in range(self.rng.integers(1, 3))]
            base_login_hour = int(self.rng.integers(8, 11))

            for day in range(self.cfg.num_days):
                date = start + timedelta(days=day)
                events_count = int(self.rng.integers(8, 20))

                gradual_exfil = self.rng.random() < 0.03
                for _ in range(events_count):
                    evt = str(self.rng.choice(self.event_types, p=[0.4, 0.08, 0.32, 0.15, 0.05]))
                    hour = int(np.clip(self.rng.normal(base_login_hour if "login" in evt else 13, 2.5), 0, 23))
                    minute = int(self.rng.integers(0, 60))
                    ts = date + timedelta(hours=hour, minutes=minute)

                    device = str(self.rng.choice(known_devices))
                    ip = str(self.rng.choice(known_ips))
                    file_name = f"{self.fake.word()}_{self.rng.integers(100,999)}.dat"
                    sensitivity = str(self.rng.choice(self.sensitivity, p=[0.45, 0.3, 0.18, 0.07]))
                    data_volume = float(max(1.0, self.rng.normal(30, 15)))
                    privilege_action = "none"
                    scenario = "normal"
                    is_attack = 0

                    if evt == "privilege_change" and self.rng.random() < 0.2:
                        privilege_action = "request"

                    # Inject insider scenarios
                    attack_roll = self.rng.random()
                    if attack_roll < 0.02:  # off-hour login
                        evt = "login_success"
                        hour = int(self.rng.choice([1, 2, 3, 4, 23]))
                        ts = date + timedelta(hours=hour, minutes=minute)
                        scenario, is_attack = "off_hour_login", 1
                    elif attack_roll < 0.035:  # unknown device
                        device = f"D-{self.rng.integers(9000, 9999)}"
                        scenario, is_attack = "unknown_device", 1
                    elif attack_roll < 0.05:  # sensitive file access
                        evt = "file_access"
                        sensitivity = str(self.rng.choice(["high", "critical"], p=[0.4, 0.6]))
                        scenario, is_attack = "sensitive_file_access", 1
                    elif attack_roll < 0.065:  # large exfil
                        evt = "data_download"
                        data_volume = float(self.rng.uniform(350, 1200))
                        sensitivity = str(self.rng.choice(["high", "critical"]))
                        scenario, is_attack = "large_data_exfiltration", 1
                    elif attack_roll < 0.075:  # privilege escalation
                        evt = "privilege_change"
                        privilege_action = "escalate"
                        scenario, is_attack = "privilege_escalation", 1

                    if gradual_exfil and evt == "data_download" and self.rng.random() < 0.55:
                        data_volume = float(data_volume + day * self.rng.uniform(2, 5))
                        scenario = "gradual_data_exfiltration"
                        is_attack = 1

                    rows.append(
                        {
                            "timestamp": ts,
                            "user_id": emp["user_id"],
                            "role": emp["role"],
                            "department": emp["department"],
                            "device_id": device,
                            "ip_address": ip,
                            "login_time": ts,
                            "event_type": evt,
                            "file_name": file_name,
                            "file_sensitivity": sensitivity,
                            "data_volume": round(data_volume, 2),
                            "privilege_action": privilege_action,
                            "scenario": scenario,
                            "is_attack": is_attack,
                        }
                    )

        df = pd.DataFrame(rows).sort_values(["user_id", "timestamp"]).reset_index(drop=True)
        return df


def generate_and_save(path: str, num_employees: int, num_days: int, seed: int = 42) -> pd.DataFrame:
    generator = SyntheticLogGenerator(DataGeneratorConfig(num_employees=num_employees, num_days=num_days, seed=seed))
    df = generator.generate()
    df.to_csv(path, index=False)
    return df
