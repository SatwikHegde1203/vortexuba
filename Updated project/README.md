# Insider Threat Detection Using User Behaviour Analytics

Modern full-stack UEBA prototype with a cinematic React + Three.js frontend, FastAPI backend, and JWT-based RBAC.

## Frontend Experience
- 3D "Data Universe" built with React Three Fiber
- Orbiting module planets around a central "Behavior Intelligence Engine"
- Floating glass analytics panels for:
  - Overview
  - Anomaly Detection
  - Peer Analysis
  - Risk Insights
  - Simulation
  - Reports
- Smooth Framer Motion transitions and micro-interactions

## Backend
- FastAPI REST API
- Synthetic user/event generation
- Isolation Forest + COPOD anomaly scoring
- Peer scoring, contextual risk scoring, attack chain correlation
- SQLite persistence
- JWT authentication + role-based access control (`admin`, `analyst`)
- Password hashing with bcrypt (with offline-safe fallback)
- Login rate limit: 5 attempts per minute

## API Endpoints
- Auth:
  - `POST /auth/login`
  - `GET /auth/me`
- Admin-only:
  - `GET /users`
  - `GET /system-status`
  - `POST /simulate-attack`
  - `GET /reports`
- Analyst/Admin:
  - `GET /risk-summary`
  - `GET /anomalies`
  - `GET /user/{id}`

## Demo Accounts
- Admin: `admin@system.com` / `admin123`
- Analyst: `analyst@system.com` / `analyst123`

## Run Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

Backend URL: `http://127.0.0.1:8000`

## Run Frontend
```bash
cd frontend
npm install
npm run dev
```

Frontend URL: `http://127.0.0.1:5173`

## Frontend Environment (optional)
```bash
# frontend/.env
VITE_API_BASE_URL=http://127.0.0.1:8000
```
