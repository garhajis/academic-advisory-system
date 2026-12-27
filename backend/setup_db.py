"""
Creates the database from database/schema.sql and loads demo accounts.

Run once (and any time you want to reset):  python setup_db.py
WARNING: this drops and recreates all tables.
"""
import os
import json
import random
import pymysql
from werkzeug.security import generate_password_hash

import config
from ml import predictor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCHEMA = os.path.join(ROOT, "database", "schema.sql")

DEMO_PASSWORD = "password123"
STAFF = [
    ("System Administrator", "admin@zetech.ac.ke", "admin"),
    ("Samuel Maina", "s.maina@zetech.ac.ke", "advisor"),
    ("Grace Wanjiru", "g.wanjiru@zetech.ac.ke", "advisor"),
]
STUDENTS = [
    ("Brian Otieno", "BBIT-01-0101/2024", "Bachelor of Business Information Technology", 2, "good"),
    ("Faith Mwangi", "BBIT-01-0102/2024", "Bachelor of Business Information Technology", 2, "risk"),
    ("Kevin Kiptoo", "BSCS-01-0201/2023", "BSc Computer Science", 3, "average"),
    ("Mercy Achieng", "BSCS-01-0202/2023", "BSc Computer Science", 3, "good"),
    ("Dennis Kamau", "DIT-01-0301/2025", "Diploma in Information Technology", 1, "risk"),
    ("Aisha Mohamed", "BBIT-01-0103/2024", "Bachelor of Business Information Technology", 2, "average"),
    ("Peter Njoroge", "BSCS-01-0203/2023", "BSc Computer Science", 3, "risk"),
    ("Sharon Chebet", "DIT-01-0302/2025", "Diploma in Information Technology", 1, "good"),
]
PROFILES = {
    "good":    dict(attendance_rate=(85, 98), cat_avg=(65, 85), assignment_avg=(70, 90),
                    prev_gpa=(3.0, 3.8), study_hours=(14, 22), units_failed=(0, 0)),
    "average": dict(attendance_rate=(70, 85), cat_avg=(50, 65), assignment_avg=(58, 72),
                    prev_gpa=(2.4, 3.0), study_hours=(9, 14), units_failed=(0, 1)),
    "risk":    dict(attendance_rate=(45, 68), cat_avg=(30, 48), assignment_avg=(40, 58),
                    prev_gpa=(1.6, 2.3), study_hours=(3, 8), units_failed=(1, 3)),
}
SEMESTERS = ["Jan-Apr 2026", "May-Aug 2026", "Sep-Dec 2026"]


def run_schema():
    conn = pymysql.connect(host=config.DB_HOST, port=config.DB_PORT,
                           user=config.DB_USER, password=config.DB_PASSWORD, autocommit=True)
    with open(SCHEMA) as f:
        statements = [s.strip() for s in f.read().split(";") if s.strip()]
    with conn.cursor() as cur:
        for stmt in statements:
            lines = [l for l in stmt.splitlines() if not l.strip().startswith("--")]
            if "\n".join(lines).strip():
                cur.execute(stmt)
    conn.close()


def rand_record(profile, drift=0.0):
    rec = {}
    for k, (lo, hi) in PROFILES[profile].items():
        if k == "units_failed":
            rec[k] = random.randint(lo, hi)
        else:
            v = random.uniform(lo, hi) * (1 + drift)
            cap = 4.0 if k == "prev_gpa" else (100 if k != "study_hours" else 40)
            rec[k] = round(min(v, cap), 2 if k == "prev_gpa" else 1)
    return rec


def seed():
    random.seed(7)
    from db import execute, query
    pw = generate_password_hash(DEMO_PASSWORD)

    for name, email, role in STAFF:
        execute("INSERT INTO users (full_name, email, password_hash, role) VALUES (%s,%s,%s,%s)",
                (name, email, pw, role))
    advisors = [r["id"] for r in query("SELECT id FROM users WHERE role='advisor' ORDER BY id")]

    for i, (name, reg, prog, year, profile) in enumerate(STUDENTS):
        email = name.lower().replace(" ", ".") + "@students.zetech.ac.ke"
        uid = execute("INSERT INTO users (full_name, email, password_hash, role) VALUES (%s,%s,%s,'student')",
                      (name, email, pw))
        sid = execute("INSERT INTO students (user_id, reg_no, programme, year_of_study, advisor_id) "
                      "VALUES (%s,%s,%s,%s,%s)", (uid, reg, prog, year, advisors[i % len(advisors)]))
        # Three semesters of history, slight trend up or down
        trend = 0.04 if profile != "risk" else -0.04
        for s_i, sem in enumerate(SEMESTERS):
            rec = rand_record(profile, drift=trend * (s_i - 1))
            rid = execute("""INSERT INTO academic_records (student_id, semester, attendance_rate, cat_avg,
                             assignment_avg, prev_gpa, study_hours, units_failed)
                             VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
                          (sid, sem, rec["attendance_rate"], rec["cat_avg"], rec["assignment_avg"],
                           rec["prev_gpa"], rec["study_hours"], rec["units_failed"]))
            res = predictor.predict(rec)
            execute("""INSERT INTO predictions (student_id, record_id, risk_probability, risk_level,
                       recommendations, model_name) VALUES (%s,%s,%s,%s,%s,%s)""",
                    (sid, rid, res["risk_probability"], res["risk_level"],
                     json.dumps(res["recommendations"]), res["model_name"]))
        if profile == "risk":
            execute("INSERT INTO advisor_notes (student_id, advisor_id, note) VALUES (%s,%s,%s)",
                    (sid, advisors[i % len(advisors)],
                     "Please book a one-on-one session with me this week to agree on a recovery plan."))


if __name__ == "__main__":
    print("Creating database and tables...")
    run_schema()
    print("Loading demo data...")
    seed()
    print("\nDone! Demo logins (password for all: %s)" % DEMO_PASSWORD)
    print("  Admin:   admin@zetech.ac.ke")
    print("  Advisor: s.maina@zetech.ac.ke")
    print("  Student: brian.otieno@students.zetech.ac.ke  (low risk)")
    print("  Student: faith.mwangi@students.zetech.ac.ke  (high risk)")
