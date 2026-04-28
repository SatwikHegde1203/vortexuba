# Backend (FastAPI)

Run locally:

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

API base URL: `http://127.0.0.1:8000`

Endpoints:
- `POST /login` (also available as `POST /auth/login`)
- `GET /auth/me`
- Admin-only: `GET /users`, `GET /system-status`, `GET /reports`, `POST /simulate-attack`
- Analyst/Admin: `GET /risk-summary`, `GET /anomalies`, `GET /user/{id}`

Default users:
- `admin@system.com` / `admin123`
- `analyst@system.com` / `analyst123`
