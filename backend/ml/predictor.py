"""Loads the trained model and turns academic indicators into advice."""
import os
import joblib
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(HERE, "model.pkl")

_bundle = None


def load_model(force=False):
    global _bundle
    if _bundle is None or force:
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError("Model not trained yet. Run: python ml/train_model.py")
        _bundle = joblib.load(MODEL_PATH)
    return _bundle


def risk_level(prob):
    if prob >= 0.6:
        return "High"
    if prob >= 0.35:
        return "Medium"
    return "Low"


def recommendations(r, level):
    """Rule-based, explainable advice driven by the student's weakest indicators."""
    recs = []
    if r["attendance_rate"] < 75:
        recs.append({"area": "Attendance",
                     "advice": f"Attendance is {r['attendance_rate']:.0f}%. Aim for at least 75% - "
                               "missed classes are the strongest early warning sign. Set reminders "
                               "and talk to your lecturers about any classes you have missed."})
    if r["cat_avg"] < 50:
        recs.append({"area": "CATs",
                     "advice": f"CAT average is {r['cat_avg']:.0f}%. Revise past CAT papers, "
                               "attend remedial/consultation hours and form a study group for weak units."})
    if r["assignment_avg"] < 60:
        recs.append({"area": "Assignments",
                     "advice": f"Assignment average is {r['assignment_avg']:.0f}%. Start assignments early, "
                               "follow the marking rubric and use the library's writing support."})
    if r["prev_gpa"] < 2.5:
        recs.append({"area": "GPA",
                     "advice": f"Previous GPA is {r['prev_gpa']:.2f}. Consider a lighter unit load next "
                               "semester and agree a recovery plan with your academic advisor."})
    if r["study_hours"] < 10:
        recs.append({"area": "Study time",
                     "advice": f"You study about {r['study_hours']:.0f} hrs/week. Build a timetable "
                               "targeting 12-15 hrs of focused independent study per week."})
    if r["units_failed"] > 0:
        recs.append({"area": "Failed units",
                     "advice": f"You have {int(r['units_failed'])} failed/retake unit(s). Register for "
                               "supplementary exams or retakes early and prioritise them in your schedule."})

    if level == "High":
        recs.insert(0, {"area": "Priority",
                        "advice": "You are flagged as high risk. Book a meeting with your academic "
                                  "advisor this week and consider student counselling services if "
                                  "personal issues are affecting your studies."})
    if not recs:
        recs.append({"area": "Keep it up",
                     "advice": "Your indicators look healthy. Keep your current routine and consider "
                               "peer tutoring or leadership opportunities."})
    return recs


def predict(record):
    bundle = load_model()
    X = pd.DataFrame([{f: float(record[f]) for f in bundle["features"]}])
    prob = float(bundle["pipeline"].predict_proba(X)[0, 1])
    level = risk_level(prob)
    return {
        "risk_probability": round(prob, 4),
        "risk_level": level,
        "recommendations": recommendations(record, level),
        "model_name": bundle["model_name"],
    }
