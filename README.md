# Eneba marketplace (internship assignment)

An Eneba-style marketplace for digital game keys: a React + TypeScript frontend, a Go REST API and PostgreSQL.

**Live demo:** https://frontend-production-8bc72999.up.railway.app (Stripe test mode, no real money)

- `backend/`: Go API
- `frontend/`: React app (Vite)
- `docs/PLAN.md`: scope, status and decisions
- `docs/ai-logs/`: full AI conversation history

## Run locally

You need Docker, Go 1.27+ and Node 24+.

```powershell
docker compose up -d --wait          # Postgres on localhost:5433

cd backend
go run ./cmd/api                     # API on http://localhost:8080

cd ../frontend
npm install
npm run dev                          # app on http://localhost:5173
```

Open http://localhost:5173.

To try checkout, copy `backend/.env.example` to `backend/.env`, fill in a free [Stripe test key](https://dashboard.stripe.com/test/apikeys) and restart the API. Pay with the card 4242 4242 4242 4242, any future date and any security code.
