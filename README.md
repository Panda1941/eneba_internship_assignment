# Eneba marketplace (internship assignment)

An Eneba-style marketplace for digital game keys: a React + TypeScript frontend, a Go REST API and PostgreSQL.

**Live demo:** https://eneba-internship-demo.up.railway.app

To buy something, create an account with any made-up email and pay with the test card `4242 4242 4242 4242`, any future date and any security code. Payments run in Stripe's test mode, so no real money moves and the keys are made up.

![Homepage](docs/screenshots/home.png)

| Search that copes with typos | Several sellers per product |
|---|---|
| ![Searching for "skirym" finds Skyrim](docs/screenshots/search.png) | ![Product page with four offers](docs/screenshots/product.png) |

<details>
<summary>More screenshots: checkout and phone</summary>

![Checkout](docs/screenshots/checkout.png)

<img src="docs/screenshots/home-phone.png" alt="Homepage on a phone" width="300"> <img src="docs/screenshots/product-phone.png" alt="Product page on a phone, warning that the key doesn't work in Lithuania" width="300">

</details>

## What it does

- **Homepage:** the API returns the list of blocks (banner, categories, best sellers, deals, new releases), and each block loads from its own endpoint. If one fails, the rest still show.
- **Store:** filters by platform, region, type, genre and price, sorting and pages, all kept in the URL.
- **Search:** suggestions while typing, from any page with the store header. It handles typos ("skirym"), partial names and short forms ("gta 5", "rdr2").
- **Product page:** offers from several sellers, screenshots, an activation guide, and a warning when a key won't work in your country.
- **Checkout:** cart, Stripe payment by card or Klarna, then the key and the order history.
- **Accounts:** email and password sign-in, and a wishlist.

## How it's built

```
React app (Vite)  ──/api──>  Go REST API  ──>  PostgreSQL
                                  ^
                                  └── Stripe (payment page and webhook)
```

- `backend/`: Go standard library router, `pgx` for the database, `goose` migrations that run on startup
- `frontend/`: React 19, React Router and SCSS modules, with design tokens taken from eneba.com
- `docs/PLAN.md`: scope, data model, every endpoint, and all decisions with their reasons
- [`docs/ai-logs/FULL_LOG.md`](docs/ai-logs/FULL_LOG.md): full AI conversation history in one file (download it, GitHub does not preview files this large)

A few decisions worth knowing:

- **Two buyers can't get the same key.** Checkout reserves keys with row locks in the database, and a test races 8 buyers for the last key.
- **An order completes exactly once.** The Stripe webhook, the buyer's return and a background check can all complete it, and all go through one function that locks the order.
- **Search uses its own word list** instead of comparing whole names, because every name ends in something like "Steam Key GLOBAL".
- **Prices are never trusted from the browser.** The cart stores only offer ids and quantities, and the server checks price and stock again at checkout.

## Known limits

Left out to do the main purchase flow properly:

- No email verification or password reset, because there is no email service.
- No limit on sign-in attempts.
- No refunds from the site, and no tools for sellers. The catalog comes from a seed script.
- The backend has automated tests; the frontend was checked by hand and in a browser.

## Run locally

You need Docker, Go 1.27+ and Node 24+. From the repo root:

```powershell
docker compose up -d --wait          # Postgres on localhost:5433

cd backend
go run ./cmd/seed                    # demo data, first time only
go run ./cmd/api                     # API on http://localhost:8080
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev                          # app on http://localhost:5173
```

To try checkout locally, copy `backend/.env.example` to `backend/.env`, fill in a free [Stripe test key](https://dashboard.stripe.com/test/apikeys) and restart the API.

## Tests

With the database running and the API started once, so its tables exist:

```powershell
cd backend
go vet ./...
go test ./...

cd ../frontend
npm run lint
npm run build
```
