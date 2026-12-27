"""
AI-Powered Student Academic Advisory System - Flask REST API
Run:  python app.py   (serves on http://localhost:5001)
"""
import json
import datetime as dt
from decimal import Decimal
from functools import wraps

import jwt
from flask import Flask, request, jsonify, g
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash

import config
from db import query, execute
from ml import predictor

app = Flask(__name__)
CORS(app)

FEATURES = ["attendance_rate", "cat_avg", "assignment_avg", "prev_gpa", "study_hours", "units_failed"]
LIMITS = {"attendance_rate": (0, 100), "cat_avg": (0, 100), "assignment_avg": (0, 100),
          "prev_gpa": (0, 4), "study_hours": (0, 80), "units_failed": (0, 20)}


# ---------- helpers ----------
def clean(obj):
    """Make DB rows JSON friendly (Decimal -> float, datetime -> ISO string)."""
    if isinstance(obj, list):
        return [clean(o) for o in obj]
    if isinstance(obj, dict):
        return {k: clean(v) for k, v in obj.items()}
    if isinstance(obj, Decimal):
        return float(obj)
    if isinstance(obj, (dt.datetime, dt.date)):
        return obj.isoformat()
    return obj


def err(msg, code=400):
    return jsonify({"error": msg}), code


def make_token(user):
    payload = {"sub": str(user["id"]), "role": user["role"],
               "exp": dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=config.TOKEN_HOURS)}
    return jwt.encode(payload, config.SECRET_KEY, algorithm="HS256")


def auth(*roles):
    """Require a valid token; optionally restrict to roles."""
    def deco(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            header = request.headers.get("Authorization", "")
            if not header.startswith("Bearer "):
                return err("Login required", 401)
            try:
                data = jwt.decode(header[7:], config.SECRET_KEY, algorithms=["HS256"])
            except jwt.PyJWTError:
                return err("Session expired, please log in again", 401)
            user = query("SELECT id, full_name, email, role FROM users WHERE id=%s", (int(data["sub"]),), one=True)
            if not user:
                return err("User not found", 401)
            if roles and user["role"] not in roles:
                return err("You do not have access to this page", 403)
            g.user = user
            return fn(*args, **kwargs)
        return wrapper
    return deco


def student_for_user(user_id):
    return query("""SELECT s.*, u.full_name, u.email, a.full_name AS advisor_name
                    FROM students s JOIN users u ON u.id = s.user_id
                    LEFT JOIN users a ON a.id = s.advisor_id
                    WHERE s.user_id=%s""", (user_id,), one=True)


def student_detail(student_id):
    student = query("""SELECT s.*, u.full_name, u.email, a.full_name AS advisor_name
                       FROM students s JOIN users u ON u.id = s.user_id
                       LEFT JOIN users a ON a.id = s.advisor_id WHERE s.id=%s""", (student_id,), one=True)
    if not student:
        return None
    history = query("""SELECT r.*, p.risk_probability, p.risk_level, p.recommendations, p.model_name
                       FROM academic_records r LEFT JOIN predictions p ON p.record_id = r.id
                       WHERE r.student_id=%s ORDER BY r.created_at, r.id""", (student_id,))
    for h in history:
        h["recommendations"] = json.loads(h["recommendations"]) if h.get("recommendations") else []
    notes = query("""SELECT n.id, n.note, n.created_at, u.full_name AS advisor_name
                     FROM advisor_notes n JOIN users u ON u.id = n.advisor_id
                     WHERE n.student_id=%s ORDER BY n.created_at DESC, n.id DESC""", (student_id,))
    return clean({"student": student, "history": history,
                  "latest": history[-1] if history else None, "notes": notes})


def validate_record(data):
    rec = {}
    for f in FEATURES:
        if data.get(f) in (None, ""):
            raise ValueError(f"{f.replace('_', ' ').title()} is required")
        try:
            v = float(data[f])
        except (TypeError, ValueError):
            raise ValueError(f"{f.replace('_', ' ').title()} must be a number")
        lo, hi = LIMITS[f]
        if not lo <= v <= hi:
            raise ValueError(f"{f.replace('_', ' ').title()} must be between {lo} and {hi}")
        rec[f] = v
    rec["units_failed"] = int(rec["units_failed"])
    return rec


def save_record_and_predict(student_id, semester, rec):
    record_id = execute(
        f"""INSERT INTO academic_records (student_id, semester, {', '.join(FEATURES)})
            VALUES (%s, %s, {', '.join(['%s'] * len(FEATURES))})""",
        (student_id, semester, *[rec[f] for f in FEATURES]))
    result = predictor.predict(rec)
    execute("""INSERT INTO predictions (student_id, record_id, risk_probability, risk_level,
               recommendations, model_name) VALUES (%s,%s,%s,%s,%s,%s)""",
            (student_id, record_id, result["risk_probability"], result["risk_level"],
             json.dumps(result["recommendations"]), result["model_name"]))
    return result


# ---------- auth ----------
@app.post("/api/auth/register")
def register():
    d = request.get_json() or {}
    required = ["full_name", "email", "password", "reg_no", "programme", "year_of_study"]
    if any(not str(d.get(k, "")).strip() for k in required):
        return err("Please fill in all fields")
    if len(d["password"]) < 6:
        return err("Password must be at least 6 characters")
    if query("SELECT id FROM users WHERE email=%s", (d["email"].lower(),), one=True):
        return err("An account with this email already exists")
    if query("SELECT id FROM students WHERE reg_no=%s", (d["reg_no"],), one=True):
        return err("This registration number is already registered")

    # Auto-assign the advisor with the fewest students
    advisor = query("""SELECT u.id FROM users u LEFT JOIN students s ON s.advisor_id = u.id
                       WHERE u.role='advisor' GROUP BY u.id ORDER BY COUNT(s.id) LIMIT 1""", one=True)
    uid = execute("INSERT INTO users (full_name, email, password_hash, role) VALUES (%s,%s,%s,'student')",
                  (d["full_name"].strip(), d["email"].lower().strip(), generate_password_hash(d["password"])))
    execute("INSERT INTO students (user_id, reg_no, programme, year_of_study, advisor_id) VALUES (%s,%s,%s,%s,%s)",
            (uid, d["reg_no"].strip(), d["programme"].strip(), int(d["year_of_study"]),
             advisor["id"] if advisor else None))
    user = query("SELECT id, full_name, email, role FROM users WHERE id=%s", (uid,), one=True)
    return jsonify({"token": make_token(user), "user": user}), 201


@app.post("/api/auth/login")
def login():
    d = request.get_json() or {}
    user = query("SELECT * FROM users WHERE email=%s", ((d.get("email") or "").lower().strip(),), one=True)
    if not user or not check_password_hash(user["password_hash"], d.get("password", "")):
        return err("Invalid email or password", 401)
    safe = {k: user[k] for k in ("id", "full_name", "email", "role")}
    return jsonify({"token": make_token(safe), "user": safe})


@app.get("/api/me")
@auth()
def me():
    return jsonify(g.user)


# ---------- student ----------
@app.get("/api/student/dashboard")
@auth("student")
def student_dashboard():
    s = student_for_user(g.user["id"])
    if not s:
        return err("Student profile not found", 404)
    return jsonify(student_detail(s["id"]))


@app.post("/api/student/records")
@auth("student")
def submit_record():
    s = student_for_user(g.user["id"])
    d = request.get_json() or {}
    semester = (d.get("semester") or "").strip()
    if not semester:
        return err("Semester is required")
    try:
        rec = validate_record(d)
    except ValueError as e:
        return err(str(e))
    result = save_record_and_predict(s["id"], semester, rec)
    return jsonify(result), 201


@app.post("/api/feedback")
@auth()
def feedback():
    d = request.get_json() or {}
    try:
        rating = int(d.get("rating", 0))
    except (TypeError, ValueError):
        rating = 0
    if not 1 <= rating <= 5:
        return err("Rating must be between 1 and 5")
    execute("INSERT INTO feedback (user_id, rating, comment) VALUES (%s,%s,%s)",
            (g.user["id"], rating, (d.get("comment") or "").strip()))
    return jsonify({"message": "Thank you for your feedback"}), 201


# ---------- advisor ----------
LATEST_PRED = """
  SELECT s.id, s.reg_no, s.programme, s.year_of_study, u.full_name, u.email,
         p.risk_probability, p.risk_level, p.created_at AS assessed_at,
         a.full_name AS advisor_name
  FROM students s
  JOIN users u ON u.id = s.user_id
  LEFT JOIN users a ON a.id = s.advisor_id
  LEFT JOIN predictions p ON p.id = (SELECT p2.id FROM predictions p2
                                     WHERE p2.student_id = s.id ORDER BY p2.created_at DESC, p2.id DESC LIMIT 1)
"""


@app.get("/api/advisor/students")
@auth("advisor", "admin")
def advisor_students():
    if g.user["role"] == "advisor":
        rows = query(LATEST_PRED + " WHERE s.advisor_id=%s ORDER BY p.risk_probability DESC", (g.user["id"],))
    else:
        rows = query(LATEST_PRED + " ORDER BY p.risk_probability DESC")
    return jsonify(clean(rows))


def can_view(student_id):
    if g.user["role"] == "admin":
        return True
    return bool(query("SELECT id FROM students WHERE id=%s AND advisor_id=%s",
                      (student_id, g.user["id"]), one=True))


@app.get("/api/advisor/students/<int:student_id>")
@auth("advisor", "admin")
def advisor_student(student_id):
    if not can_view(student_id):
        return err("This student is not assigned to you", 403)
    detail = student_detail(student_id)
    return jsonify(detail) if detail else err("Student not found", 404)


@app.post("/api/advisor/students/<int:student_id>/notes")
@auth("advisor", "admin")
def add_note(student_id):
    if not can_view(student_id):
        return err("This student is not assigned to you", 403)
    note = ((request.get_json() or {}).get("note") or "").strip()
    if not note:
        return err("Note cannot be empty")
    execute("INSERT INTO advisor_notes (student_id, advisor_id, note) VALUES (%s,%s,%s)",
            (student_id, g.user["id"], note))
    return jsonify({"message": "Note saved"}), 201


# ---------- admin ----------
@app.get("/api/admin/stats")
@auth("admin")
def admin_stats():
    counts = query("SELECT role, COUNT(*) AS n FROM users GROUP BY role")
    latest = query(LATEST_PRED)
    risk = {"High": 0, "Medium": 0, "Low": 0, "Not assessed": 0}
    for r in latest:
        risk[r["risk_level"] or "Not assessed"] += 1
    fb = query("SELECT COUNT(*) AS n, AVG(rating) AS avg FROM feedback", one=True)
    recent_fb = query("""SELECT f.rating, f.comment, f.created_at, u.full_name, u.role
                         FROM feedback f JOIN users u ON u.id = f.user_id
                         ORDER BY f.created_at DESC LIMIT 10""")
    return jsonify(clean({
        "users": {c["role"]: c["n"] for c in counts},
        "risk_distribution": risk,
        "assessments": query("SELECT COUNT(*) AS n FROM predictions", one=True)["n"],
        "feedback": {"count": fb["n"], "average": round(float(fb["avg"]), 2) if fb["avg"] else None,
                     "recent": recent_fb},
    }))


@app.get("/api/admin/model")
@auth("admin")
def model_metrics():
    try:
        with open(predictor.MODEL_PATH.replace("model.pkl", "metrics.json")) as f:
            return jsonify(json.load(f))
    except FileNotFoundError:
        return err("Model has not been trained yet", 404)


@app.post("/api/admin/retrain")
@auth("admin")
def retrain():
    from ml.train_model import train
    metrics = train()
    predictor.load_model(force=True)
    return jsonify(metrics)


@app.get("/api/admin/users")
@auth("admin")
def list_users():
    return jsonify(clean(query("SELECT id, full_name, email, role, created_at FROM users ORDER BY role, full_name")))


@app.get("/api/admin/advisors")
@auth("admin")
def list_advisors():
    return jsonify(clean(query("""SELECT u.id, u.full_name, COUNT(s.id) AS students
                                  FROM users u LEFT JOIN students s ON s.advisor_id = u.id
                                  WHERE u.role='advisor' GROUP BY u.id, u.full_name ORDER BY u.full_name""")))


@app.post("/api/admin/users")
@auth("admin")
def create_user():
    d = request.get_json() or {}
    role = d.get("role")
    if role not in ("student", "advisor", "admin"):
        return err("Role must be student, advisor or admin")
    if any(not str(d.get(k, "")).strip() for k in ("full_name", "email", "password")):
        return err("Please fill in all fields")
    if len(d["password"]) < 6:
        return err("Password must be at least 6 characters")
    email = d["email"].lower().strip()
    if query("SELECT id FROM users WHERE email=%s", (email,), one=True):
        return err("An account with this email already exists")

    advisor_id = None
    if role == "student":
        if any(not str(d.get(k, "")).strip() for k in ("reg_no", "programme", "year_of_study")):
            return err("Registration number, programme and year are required for students")
        reg_no = d["reg_no"].strip()
        if query("SELECT id FROM students WHERE reg_no=%s", (reg_no,), one=True):
            return err("This registration number is already registered")
        try:
            year = int(d["year_of_study"])
        except (TypeError, ValueError):
            return err("Year of study must be a number")
        if not 1 <= year <= 4:
            return err("Year of study must be between 1 and 4")
        if str(d.get("advisor_id") or "").strip():
            advisor = query("SELECT id FROM users WHERE id=%s AND role='advisor'", (int(d["advisor_id"]),), one=True)
            if not advisor:
                return err("Selected advisor was not found")
        else:  # auto-assign the advisor with the fewest students
            advisor = query("""SELECT u.id FROM users u LEFT JOIN students s ON s.advisor_id = u.id
                               WHERE u.role='advisor' GROUP BY u.id ORDER BY COUNT(s.id) LIMIT 1""", one=True)
        advisor_id = advisor["id"] if advisor else None

    uid = execute("INSERT INTO users (full_name, email, password_hash, role) VALUES (%s,%s,%s,%s)",
                  (d["full_name"].strip(), email, generate_password_hash(d["password"]), role))
    if role == "student":
        execute("INSERT INTO students (user_id, reg_no, programme, year_of_study, advisor_id) VALUES (%s,%s,%s,%s,%s)",
                (uid, reg_no, d["programme"].strip(), year, advisor_id))
    return jsonify({"message": f"{role.title()} account created"}), 201


@app.get("/api/health")
def health():
    try:
        query("SELECT 1")
        db_ok = True
    except Exception:
        db_ok = False
    try:
        predictor.load_model()
        model_ok = True
    except Exception:
        model_ok = False
    return jsonify({"api": True, "database": db_ok, "model": model_ok})


if __name__ == "__main__":
    app.run(debug=True, port=5001)
