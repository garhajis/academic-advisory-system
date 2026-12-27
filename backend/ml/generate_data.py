"""
Generates a representative synthetic student dataset.

Used until real (anonymised) Zetech student data is approved for use.
Replace data/students.csv with the real dataset (same column names) and
re-run train_model.py - nothing else needs to change.
"""
import os
import numpy as np
import pandas as pd

FEATURES = ["attendance_rate", "cat_avg", "assignment_avg",
            "prev_gpa", "study_hours", "units_failed"]
TARGET = "at_risk"

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(HERE, "data", "students.csv")


def generate(n=1500, seed=42):
    rng = np.random.default_rng(seed)

    # A latent "engagement" trait drives correlated indicators
    engagement = rng.normal(0, 1, n)

    attendance = np.clip(78 + 12 * engagement + rng.normal(0, 8, n), 20, 100)
    study_hours = np.clip(12 + 5 * engagement + rng.normal(0, 4, n), 0, 40)
    prev_gpa = np.clip(2.8 + 0.5 * engagement + rng.normal(0, 0.45, n), 0, 4)
    cat_avg = np.clip(58 + 10 * engagement + 6 * (prev_gpa - 2.8) + rng.normal(0, 9, n), 0, 100)
    assignment_avg = np.clip(65 + 9 * engagement + rng.normal(0, 10, n), 0, 100)
    units_failed = np.clip(rng.poisson(np.exp(-0.2 - 0.9 * engagement)), 0, 6)

    # Probability of being at risk (failing / dropping out) - noisy on purpose
    logit = (
        -0.9
        - 0.045 * (attendance - 78)
        - 0.05 * (cat_avg - 58)
        - 0.02 * (assignment_avg - 65)
        - 0.9 * (prev_gpa - 2.8)
        - 0.05 * (study_hours - 12)
        + 0.45 * units_failed
        + rng.normal(0, 1.1, n)
    )
    prob = 1 / (1 + np.exp(-logit))
    at_risk = (rng.random(n) < prob).astype(int)

    df = pd.DataFrame({
        "attendance_rate": attendance.round(1),
        "cat_avg": cat_avg.round(1),
        "assignment_avg": assignment_avg.round(1),
        "prev_gpa": prev_gpa.round(2),
        "study_hours": study_hours.round(1),
        "units_failed": units_failed.astype(int),
        TARGET: at_risk,
    })
    return df


if __name__ == "__main__":
    os.makedirs(os.path.dirname(DATA_PATH), exist_ok=True)
    df = generate()
    df.to_csv(DATA_PATH, index=False)
    print(f"Saved {len(df)} rows to {DATA_PATH}  (at-risk rate: {df[TARGET].mean():.1%})")
