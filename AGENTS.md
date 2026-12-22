# AGENTS.md

Guidance for AI coding agents (Claude Code, Codex, Gemini and others) working in this repository.

This is an Eneba-style digital game key marketplace, built as an internship assignment. The full assignment text is in `docs/REQUIREMENTS.md`; the scope decisions live in `docs/PLAN.md`. Read both before starting a feature.

It is one git repo with two apps:

- `backend/` is a Go REST API (standard library `net/http` router, `pgx` for PostgreSQL, `goose` for SQL migrations).
- `frontend/` is React 19, TypeScript and Vite.

## Branches

- `main` is production. Railway deploys from it.
- `dev` is the integration branch. Start feature branches from `dev` and merge them back into `dev`.
- A release is a PR from `dev` to `main`.

## Commands

From the repo root:

```powershell
docker compose up -d --wait     # Postgres 18 on localhost:5433 (user/password/db: eneba)
```

Backend (from `backend/`):

```powershell
go run ./cmd/api                # http://localhost:8080, migrations run on startup
go vet ./...
go test ./...
go run ./cmd/seed               # demo data into an empty database (-reset wipes it first)
```

Frontend (from `frontend/`):

```powershell
npm install
npm run dev                     # http://localhost:5173, proxies /api to http://localhost:8080
npm run build                   # tsc -b && vite build
npm run lint                    # oxlint
```

## Configuration

The backend reads environment variables, and locally also `backend/.env` (ignored by git, see `.env.example`). Everything but checkout works without setting any.

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `8080` | Railway sets it. |
| `DATABASE_URL` | the local Docker database | Railway: reference the Postgres service's `DATABASE_URL`. |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated list of allowed frontend origins. |
| `FRONTEND_URL` | `http://localhost:5173` | Where Stripe sends the buyer back to. |
| `STRIPE_SECRET_KEY` | empty: checkout is off | Test keys only; the API refuses to start with a live one. Never print it: tool output ends up in the AI logs. |
| `STRIPE_WEBHOOK_SECRET` | empty: webhook is off | From the Stripe dashboard's webhook, or `stripe listen` locally. |

The frontend reads `VITE_API_URL` at build time. Leave it empty locally, where the Vite proxy handles `/api`.

## Architecture

- **Backend layout:** `cmd/api` is the entry point. `internal/config` reads env vars, `internal/database` holds the pool and migrations, `internal/httpapi` holds the routes and handlers, `internal/catalog` the product queries, `internal/auth` accounts and sessions, `internal/checkout` orders and payment.
- **Migrations** are SQL files in `backend/internal/database/migrations/`, named `NNNNN_description.sql` with `-- +goose Up` and `-- +goose Down` sections. They are embedded in the binary and run on startup. Never edit a migration that has reached `main`; add a new one.
- **All API routes** live under `/api`.
- **The frontend displays what the API returns.** The brief requires that homepage blocks get their content from the backend, so don't hardcode product data, banners or lists in the frontend.
- **Frontend API calls** go through `src/api/`, one file per resource, built on `src/api/client.ts`.
- **Styles** are SCSS. Design tokens (colors, typography, spacing, radii, layout, effects) live in `frontend/src/styles/`, one partial each, forwarded by `_tokens.scss`. Component styles are CSS Modules (`Name.module.scss`) that start with `@use 'tokens' as *;`. Use a token instead of a raw value; add a token when one is missing. The root font size is 62.5%, so `1.6rem` is 16px.

## Conventions

- Frontend style: single quotes, no semicolons.
- Go: `gofmt` formatting, errors wrapped with `fmt.Errorf("doing x: %w", err)`.
- Record a decision that someone could later undo by accident (a scope cut, a library choice, a surprising value) in the Decisions section of `docs/PLAN.md`.

## AI conversation logs

Submitting the full AI conversation history is a hard requirement of the assignment. Logs live in `docs/ai-logs/`, one Markdown file per session. See `docs/ai-logs/README.md` for how they are made. Commit them along with the work they describe. Before committing, check that no secret (an API key or password) appears in them.
