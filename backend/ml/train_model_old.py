"""
Trains and compares five classifiers, then saves the best one.

Models: Logistic Regression, Decision Tree, Random Forest, SVM, kNN
Selection metric: ROC-AUC on the held-out test set (F1 as tie-breaker)

Run:  python ml/train_model.py
"""
import os
import sys
import json
import joblib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pandas as pd
from datetime import datetime

from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.neighbors import KNeighborsClassifier
from sklearn.metrics import (accuracy_score, precision_score, recall_score,
                             f1_score, roc_auc_score, confusion_matrix)

from generate_data import generate, FEATURES, TARGET, DATA_PATH  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(HERE, "model.pkl")
METRICS_PATH = os.path.join(HERE, "metrics.json")


def build_models():
    return {
        "Logistic Regression": LogisticRegression(max_iter=1000, class_weight="balanced"),
        "Decision Tree": DecisionTreeClassifier(max_depth=5, class_weight="balanced", random_state=42),
        "Random Forest": RandomForestClassifier(n_estimators=200, max_depth=8,
                                                class_weight="balanced", random_state=42),
        "SVM": CalibratedClassifierCV(SVC(kernel="rbf", class_weight="balanced", random_state=42),
                                      ensemble=False, cv=3),
        "kNN": KNeighborsClassifier(n_neighbors=15),
    }


def load_data():
    if not os.path.exists(DATA_PATH):
        os.makedirs(os.path.dirname(DATA_PATH), exist_ok=True)
        generate().to_csv(DATA_PATH, index=False)
        print(f"No dataset found - generated synthetic data at {DATA_PATH}")
    return pd.read_csv(DATA_PATH)


def train():
    df = load_data()
    X, y = df[FEATURES], df[TARGET]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42)

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    results, fitted = [], {}

    for name, clf in build_models().items():
        pipe = Pipeline([("scaler", StandardScaler()), ("clf", clf)])
        cv_f1 = cross_val_score(pipe, X_train, y_train, cv=cv, scoring="f1").mean()
        pipe.fit(X_train, y_train)
        y_pred = pipe.predict(X_test)
        y_prob = pipe.predict_proba(X_test)[:, 1]
        tn, fp, fn, tp = confusion_matrix(y_test, y_pred).ravel()
        results.append({
            "model": name,
            "accuracy": round(accuracy_score(y_test, y_pred), 3),
            "precision": round(precision_score(y_test, y_pred, zero_division=0), 3),
            "recall": round(recall_score(y_test, y_pred), 3),
            "f1": round(f1_score(y_test, y_pred), 3),
            "roc_auc": round(roc_auc_score(y_test, y_prob), 3),
            "cv_f1": round(cv_f1, 3),
            "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        })
        fitted[name] = pipe
        print(f"{name:20s} F1={results[-1]['f1']:.3f}  AUC={results[-1]['roc_auc']:.3f}")

    best = max(results, key=lambda r: (r["roc_auc"], r["f1"]))
    best_pipe = fitted[best["model"]]

    # Feature importance (coefficients for LR, importances for trees)
    clf = best_pipe.named_steps["clf"]
    importance = None
    if hasattr(clf, "coef_"):
        importance = dict(zip(FEATURES, [round(float(v), 3) for v in clf.coef_[0]]))
    elif hasattr(clf, "feature_importances_"):
        importance = dict(zip(FEATURES, [round(float(v), 3) for v in clf.feature_importances_]))

    joblib.dump({"pipeline": best_pipe, "model_name": best["model"], "features": FEATURES}, MODEL_PATH)
    metrics = {
        "trained_at": datetime.now().isoformat(timespec="seconds"),
        "dataset_rows": int(len(df)),
        "at_risk_rate": round(float(y.mean()), 3),
        "best_model": best["model"],
        "feature_importance": importance,
        "results": results,
    }
    with open(METRICS_PATH, "w") as f:
        json.dump(metrics, f, indent=2)

    print(f"\nBest model: {best['model']} (F1={best['f1']}, ROC-AUC={best['roc_auc']})")
    print(f"Saved model to {MODEL_PATH}")
    return metrics


if __name__ == "__main__":
    train()
