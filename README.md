# AI-Powered Student Academic Advisory System

Flask + Scikit-learn backend, MySQL (XAMPP) database, React frontend.

## What's inside

```
academic-advisory-system/
├── database/schema.sql        MySQL tables
├── backend/
│   ├── app.py                 Flask REST API (port 5001)
│   ├── setup_db.py            Creates the database + demo data
│   ├── config.py              DB settings (XAMPP defaults)
│   └── ml/
│       ├── generate_data.py   Synthetic student dataset
│       ├── train_model.py     Trains & compares 5 models, saves the best
│       └── predictor.py       Risk prediction + recommendations
└── frontend/                  React app (Vite, port 5173)
```

## First-time setup (Mac)

**1. Start XAMPP**: open XAMPP → Manage Servers → start **MySQL Database**.

**2. Backend** (in Terminal, inside the project folder):

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python ml/train_model.py      # trains the 5 models
python setup_db.py            # creates database + demo accounts
python app.py                 # starts the API — leave this running
```

**3. Frontend** (open a **new** Terminal tab, Cmd+T):

```bash
cd frontend
npm install
npm run dev
```

**4.** Open **http://localhost:5173** in Safari.

## Running it again later

Start MySQL in XAMPP, then:

- Tab 1: `cd backend && source venv/bin/activate && python app.py`
- Tab 2: `cd frontend && npm run dev`

## Demo accounts (password: `password123`)

| Role | Email |
|---|---|
| Admin | admin@zetech.ac.ke |
| Advisor | s.maina@zetech.ac.ke |
| Student (high risk) | faith.mwangi@students.zetech.ac.ke |
| Student (low risk) | brian.otieno@students.zetech.ac.ke |

The login page has one-click buttons for each.

## Features

- **Students**: register, submit semester indicators, get an instant risk score (Low/Medium/High), personalised recommendations, progress chart, advisor notes, rate the system.
- **Advisors**: see assigned students sorted by risk, filter/search, open a student's full report, leave follow-up notes.
- **Admin**: system stats, risk distribution, feature importance, model comparison (Accuracy, Precision, Recall, F1, ROC-AUC, CV-F1), retrain button, manage staff accounts, view feedback.

## Using real Zetech data

Replace `backend/ml/data/students.csv` with the real anonymised dataset using the same columns:

`attendance_rate, cat_avg, assignment_avg, prev_gpa, study_hours, units_failed, at_risk`

Then click **Retrain models** on the admin page (or run `python ml/train_model.py`).

## Troubleshooting

- **"Can't connect to MySQL"**: MySQL isn't started in XAMPP. If you set a root password, put it in `backend/config.py` (`DB_PASSWORD`).
- **"Something went wrong. Is the backend running?"**: the `python app.py` tab was closed. Restart it.
- **Port 5001 in use**: close the other app, or change the port in `app.py` and `frontend/vite.config.js`.
- **Reset everything to demo data**: `python setup_db.py`.
