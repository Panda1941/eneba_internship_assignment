# Plan

Working document for scope, order of work and decisions. Edit it freely.

## The brief

Build an Eneba-style marketplace (React frontend, Go backend, any database), deploy it on a free tier and submit the GitHub link, the public URL and the full AI chat history. Deadline: 7 days from receiving the assignment.

The brief's own priority: **"A few features done extensively beat many fitting minimal requirements."** Every scope cut must be one we can justify.

| Part | What the brief asks |
|---|---|
| Store | Catalog of every product, filters (platform, region, price), sorting, search by name. |
| Homepage | Blocks (banner, best sellers, deals). Each block's content comes from its own backend service or table, nothing hardcoded in the frontend. |
| Search | Search from anywhere in the app. Copes with typos and partial names. |
| Product page | Product details plus offers from several sellers to compare. |
| Checkout | Cart, simulated or test-mode payment, the buyer receives a digital key. |
| Authentication | Sign up and sign in. Checkout and order history need a signed-in user. |
| Eneba styling | Colors, typography, spacing and components follow eneba.com. |

Purchase flow: Homepage or Search → Product page → Cart → Checkout (sign-in required) → Payment → Order and key.

## Status

- [x] Repo skeleton: Go API with health check, React app, Postgres in Docker, migrations on startup
- [x] AI log export (`docs/ai-logs/`)
- [x] Data model (migration `00002` and seed script)
- [x] Store (`GET /api/products`)
- [x] Homepage (`GET /api/home` layout, one endpoint per block)
- [x] Search (suggestions in the header, results on the store page)
- [x] Product page
- [x] Authentication (email and password)
- [x] Checkout (Stripe test payment, key delivery, order history)
- [x] Wishlist (heart on the product page, `/wishlist`)
- [ ] Eneba styling (design tokens done)
- [x] Deployment on Railway

## Data model

Migration `00002_marketplace_schema.sql`. Normalized: a product has many offers (one per seller), and an offer has many keys. `go run ./cmd/seed` fills it with demo data.

```
sellers      id, name, rating
products     id, slug, name, description, image_url, platform, region, type, release_date,
             developer, publisher, genres[], msrp_cents, search_words[] (generated)
search_vocabulary  word                                         (filled by a trigger on products)
offers       id, product_id, seller_id, price_cents                  (unique product + seller)
keys         id, offer_id, code, status (available/reserved/sold)
users        id, email (unique, case-insensitive), password_hash
sessions     token_hash, user_id, expires_at                         (one row per signed-in browser)
orders       id, user_id, status (pending/paid/cancelled), total_cents, stripe_session_id,
             expires_at, paid_at, payment_url                      (one pending order per user)
order_items  id, order_id, offer_id, price_cents (price at purchase), key_id (unique)
product_images  id, product_id, image_url, thumb_url, position  (unique product + position)
wishlist_items  user_id, product_id, created_at                 (primary key user + product)
banners      id, title, image_url, image_narrow_url, link_url, position, active
```

- **Platform and region live on the product**, as on Eneba, where "Steam Key EUROPE" and "Steam Key GLOBAL" are separate pages. The filters become plain `WHERE` clauses. `platform`, `region` and `type` are text with `CHECK` constraints, so the filter options are a fixed, known list.
- **The catalog price is the lowest price among the product's in-stock offers**, computed with a join and `MIN()`. Filtering, sorting and deals use it, so a buyer never sees a price they can't buy.
- **Prices are integer cents, all in EUR.** No currency column.
- **Stock is the count of a seller's `available` keys.** Keys are seeded rows, not generated at purchase. Offers with no stock are hidden on the product page; products with no stock are hidden from the catalog.
- **Checkout reserves keys with `SELECT … FOR UPDATE SKIP LOCKED`**, so two buyers never get the same key. The order starts `pending` with `expires_at` 31 minutes ahead, the same expiry as its Stripe Checkout session (Stripe's minimum is 30).
- **The Stripe webhook marks an order `paid`** and its keys `sold`, with `WHERE status = 'pending'`. If that updates nothing (the order was already cancelled), it refunds through Stripe and logs it.
- **A sweeper cancels pending orders 5 minutes past `expires_at`.** It asks Stripe first and completes the order if it was paid. The grace period lets a payment that started just before expiry finish. In one transaction it sets the order `cancelled`, its keys back to `available`, and clears `order_items.key_id`.
- **One order item is one key.** Two copies are two rows. `order_items.key_id` is the only link between a key and an order, and it is unique.
- **Order items copy the price** at purchase, so old orders stay correct when a seller changes a price.
- **Search** matches words, not whole names. `products.search_words` is generated from the name and platform, and `search_vocabulary` lists every distinct word (see Store and search API).
- **Homepage blocks** each read their own data: banners from `banners`, best sellers from paid `order_items` counted per product, deals from products whose lowest offer is below `msrp_cents`. The category icon row comes from the platform and type values.
- **Banners** have a wide image for the active slide and a narrow one for collapsed tiles. Clicking a slide opens `link_url`, an in-app path to the deal it advertises. The seed uses Steam art, so the frontend draws `title` over the image (see Decisions).
- **Catalog rows are never cascade-deleted.** Offers, keys and order items keep their foreign keys without `ON DELETE CASCADE`, so deleting a product or seller that has sold a key fails instead of erasing order history.
- **Key codes are stored as plain text.** Fine for a demo; a real shop would encrypt them.

## Homepage API

`GET /api/home` returns the ordered block list. Each block names the endpoint its content comes from, and the frontend fetches each one separately, so a failing block shows its own error and the rest still render.

| Block | Endpoint | Source |
|---|---|---|
| Banner carousel | `GET /api/home/banners` | Active rows of `banners`, by `position`. |
| Category row | `GET /api/home/categories` | Product types, then platforms, that have in-stock products. Links to `/store?type=…` or `/store?platform=…`. |
| Best sellers | `GET /api/home/best-sellers` | Keys sold in `paid` orders, counted per product. |
| Deals | `GET /api/home/deals` | Lowest in-stock offer below `msrp_cents`, biggest discount percentage first. |
| New releases | `GET /api/home/new-releases` | Released products (`release_date <= today`), newest first. |

Product rails return 10 products, each with the catalog price (cheapest in-stock offer) and `msrpCents`. Queries live in `backend/internal/catalog`. Each rail block in the layout also carries a `linkUrl` for its "Show all" button: `/store?sort=best-selling`, `/store?sort=discount` and `/store?sort=newest`.

## Store and search API

| Endpoint | Returns |
|---|---|
| `GET /api/products` | One page (24) of listed products, the total, and the filter options with counts. |
| `GET /api/search/suggestions?q=` | Up to 5 suggested searches (game titles), the 6 best products and the total, for the search box while typing. |
| `GET /api/settings` | Countries with the regions that activate there, and currencies with their euro rate. |

`/api/products` takes `q`, `platform`, `region`, `type`, `genre` (each can repeat), `minPrice`, `maxPrice` (cents), `sort` (`relevance`, `best-selling`, `discount`, `newest`, `price-asc`, `price-desc`) and `page`. Values of one filter are alternatives; different filters all have to hold. Each option's count ignores its own filter, so with Steam ticked you still see how many GOG would add. The store page keeps all of this in its own URL. Price limits there are in the currency they were typed in (`currency=PLN`, euros if absent), so 50 zł stays 50 zł.

How a search is resolved (`internal/catalog/search.go`):

1. The query is split into words with the same database function that built the products' words (lower case, no accents or apostrophes). Filler such as "the" and "key" is dropped.
2. Each word is looked up in the vocabulary as a whole word or the start of one, otherwise as part of one. The vocabulary also holds neighbours joined ("spiderman"), initials ("gta5", "rdr2"), numerals ("civilization 6") and platform names ("ps5").
3. A word that matches nothing is corrected to the closest word of a product in stock: one edit from 4 letters, two from 6. Swapped neighbours count as one. Words with digits are never corrected.
4. A product must match every word. Ranking: how exactly the words match, games before DLCs, then keys sold.

Measured with 50,000 made-up products (85,000 words) on a laptop, after `VACUUM ANALYZE` and warm-up: most searches took 65 to 120 ms, very broad ones like "dra" about 300 ms, and the unfiltered catalog about 550 ms. With the demo catalog a search usually takes 10 to 40 ms.

**Known limit:** one query word stands for at most 200 vocabulary words, so in a much larger catalog a one or two letter word can miss some products. The demo catalog has 243 words in total.

## Product and cart API

| Endpoint | Returns |
|---|---|
| `GET /api/products/{slug}` | Details, screenshots, activation guide and in-stock offers, cheapest first. 404 for an unknown slug. |
| `GET /api/products/{slug}/related` | Up to 10 listed products that share a genre. |
| `GET /api/offers?ids=1,2` | Current price, stock and product of the given offers, for the cart. Unknown ids are left out, sold-out offers have stock 0. `alternative` is the cheapest other seller with stock. |

## Auth API

| Endpoint | Does |
|---|---|
| `POST /api/auth/register` | Creates an account and signs in. 400 or 409 with a `field` when the email or password is refused. |
| `POST /api/auth/login` | Signs in. 401 with the same message for an unknown email and a wrong password. |
| `GET /api/auth/me` | The signed-in user, or 401. |
| `POST /api/auth/logout` | Deletes the session. |

- Signing in returns a random token. The frontend keeps it in `localStorage` (`src/auth/authStore.ts`) and sends it as `Authorization: Bearer …`.
- An endpoint for signed-in users only is wrapped in `requireUser` (`internal/httpapi/auth.go`), which passes the user to the handler. Checkout and order history use it.
- A link to `/login` or `/register` can pass `state={{ from: path }}` to bring the user back there after signing in.
- **Known limitations:** malicious script on the page could read the token. There is no email verification or password reset (no email service), and no limit on sign-in attempts.

## Checkout API

All but the first and last need a signed-in user. Someone else's order answers 404.

| Endpoint | Does |
|---|---|
| `GET /api/checkout/methods` | Payment methods to choose from. |
| `POST /api/checkout` | Takes offers, quantities, a method and the total the buyer saw. Reserves the keys and returns the Stripe page's URL. 409 with a message for the buyer when stock or price changed. |
| `GET /api/orders` | The buyer's paid and pending orders, without keys. |
| `GET /api/orders/{id}` | One order, with its keys once paid. |
| `POST /api/orders/{id}/confirm` | The same, after asking Stripe whether a pending order was paid. |
| `POST /api/orders/{id}/cancel` | Closes the Stripe page and puts the keys back on sale. |
| `POST /api/stripe/webhook` | Stripe reports a paid or expired session. Verified by signature. |

- **Three things can complete an order:** the webhook, the buyer's return to `/checkout/success`, and the sweeper. All ask Stripe for the real state and go through one function that locks the order row, so doing it twice changes nothing.
- **Cancelling closes the Stripe page before releasing the keys.** The other way round, a buyer could pay for a key that was just sold to someone else.
- **Going back from Stripe,** with its link or the browser's button, lands on `/checkout?cancelled=<id>`, which cancels that order first. Otherwise the buyer's own reservation could make the last key look sold out. A buyer who just closes the payment tab gets a notice in the cart that links to the unpaid order.
- **Webhook on Railway:** set up on 2026-12-23. To redo it, add an endpoint for `https://<api>/api/stripe/webhook` in the Stripe dashboard with the events `checkout.session.completed` and `checkout.session.expired`, and set its secret as `STRIPE_WEBHOOK_SECRET`.
- **Known limitations:** no refunds or key replacement from the UI, no emails, and no limit on how often one account can start a checkout.

## Wishlist API

| Endpoint | Does |
|---|---|
| `GET /api/products/{slug}/wishlist` | How many users wishlisted the product, and whether the asking user did. Works for guests. |
| `PUT /api/products/{slug}/wishlist` | Adds the product for the signed-in user. Answers with the new status. |
| `DELETE /api/products/{slug}/wishlist` | Removes it. Answers with the new status. |
| `GET /api/wishlist` | The signed-in user's products, last added first. Sold-out ones have `priceCents: null`. |

Adding or removing twice changes nothing. A guest who clicks the heart goes to the login page and back.

## Decisions

| Date | Decision | Why |
|---|---|---|
| 2026-12-18 | One repo with `backend/` and `frontend/`. | One link to submit, and one PR can change the API and the UI together. |
| 2026-12-18 | Go standard library router, no web framework. | Go 1.22+ routing handles methods and path params; one less dependency to explain. |
| 2026-12-18 | `pgx` for Postgres, `goose` migrations embedded and run on startup. | Railway deploys need no separate migration step. |
| 2026-12-18 | `pg_trgm` extension enabled in the first migration. | Planned base for typo-tolerant search (trigram similarity). |
| 2026-12-18 | Local Postgres on port 5433. | Avoids clashing with other local Postgres instances on 5432. |
| 2026-12-18 | One AI log file per session, generated by a Stop hook. | Parallel sessions never write to the same file, and the log stays current without manual steps. |
| 2026-12-18 | Seed products, sellers, offers and keys with a seed script. Images are stored as URLs. | Lots of realistic data without building seller tooling. |
| 2026-12-18 | Payment through Stripe in test mode. | Real payment-provider flow with no real money. |
| 2026-12-18 | Two Railway services: the Go API and the static frontend. | Matches the two apps in the repo. Consequence: `*.up.railway.app` is on the Public Suffix List, so the two services are cross-site and cookies between them count as third-party. |
| 2026-12-18 | Normalized data model: `products` → `offers` → `keys` (see Data model). | Matches Eneba's product and seller split, and every key can be traced to the seller who sold it. Rejected: offers as JSONB on the product (no foreign keys, awkward price sorting, stock races) and cached `min_price` columns (stale-data risk we don't need at seed-data scale). |
| 2026-12-20 | SCSS design tokens in `frontend/src/styles/`, CSS Modules per component. Values copied from eneba.com's live stylesheet. | No magic numbers in components, and every value traces back to Eneba. |
| 2026-12-20 | Root font size 62.5% (1rem = 10px), Eneba's own convention. | Rem values read as pixels and still follow the user's browser font size. |
| 2026-12-20 | Metropolis font from `@fontsource/metropolis` (weights 400, 500, 700), not hotlinked from Eneba's CDN. | Same typeface Eneba uses, self-hosted, open license. Latin subset only, so Lithuanian letters fall back to Arial. |
| 2026-12-20 | Page background `#4618ac` and nav and cards `#351183`, both from eneba.com's CSS, not sampled from a screenshot. | The reference screenshot is about 20% darker than the live site, so sampled colors drift. One source keeps the palette consistent. |
| 2026-12-20 | Eneba's own logo SVG (`frontend/src/assets/eneba-logo.svg`), copied from `static.eneba.games/branding/v2/logoFull.svg`. | The brief asks for Eneba's look; a local copy avoids hotlinking their CDN. |
| 2026-12-20 | The homepage renders a list of typed blocks (`homeLayout.ts`). Today it is a placeholder layout with skeletons; later `GET /api/home` returns it. | The brief forbids hardcoded content, so blocks only take their shape from the frontend. |
| 2026-12-20 | Cart lives in the browser (`localStorage`). | Guests can fill a cart before signing in; the server re-checks prices and stock at checkout. No table needed. |
| 2026-12-20 | Banners get their own table; text is baked into the images; a click opens `link_url`. | The brief wants each homepage block from its own backend source. Matches how eneba.com's carousel works. |
| 2026-12-20 | Best sellers are counted from seeded paid orders, not a `sales_count` column. | Real data from the same tables checkout writes to, and no cached counter to go stale. |
| 2026-12-20 | `products.msrp_cents` is the reference price; a deal is a lowest offer below it. | Eneba shows discounts as "-35%", which needs a price to compare against. |
| 2026-12-20 | Reservations expire with the order (`orders.expires_at`, 30 min), not per key. | One timestamp per checkout, the same as the Stripe session's. Chose this over the earlier `keys.reserved_until` idea because cancelling the order has to clear `order_items.key_id` anyway, or the unique key link would block the key's next sale. |
| 2026-12-20 | Seed images are Steam store art referenced by URL (portrait `library_600x900.jpg`, `header.jpg` for DLCs without one). | Real covers without hosting them. |
| 2026-12-20 | Catalog price and deals use only in-stock offers. | An out-of-stock cheapest offer would advertise a price nobody can pay. |
| 2026-12-20 | `seed -reset` refuses to run unless `DATABASE_URL` points at localhost. | It truncates users and orders; a shell still holding the Railway URL must not wipe production. |
| 2026-12-20 | Seed buyers have password hash `!` and `@seed.invalid` emails. | They exist only to own the seeded orders; no password can match, so nobody can sign in as them. |
| 2026-12-20 | `GET /api/home` returns the block list (kind, title, `source` endpoint); each block fetches its own endpoint. Replaces the frontend `homeLayout.ts`. | The brief wants each block's content from its own backend source and nothing hardcoded in the frontend, block titles included. Separate requests let one block fail without blanking the page. |
| 2026-12-20 | Banners use Steam hero art (wide) and the portrait cover (narrow), with the title and a "Shop now" button drawn by the frontend. Replaces the "text baked into images" decision for now. | No baked-text banner images exist yet, and Eneba's own slider images advertise their promos, not our catalog. Swap in baked-text images later by changing the seed URLs and dropping the overlay. |
| 2026-12-20 | Display labels for platforms, regions and types (`Steam`, `GLOBAL`, `PlayStation`) come from the API (`backend/internal/catalog/labels.go`). | One list next to the schema's `CHECK` values; the frontend only maps categories to icons. |
| 2026-12-20 | Rails list editions as separate cards, so one game can appear twice (Elden Ring Steam GLOBAL and EUROPE). | Matches the data model, where each platform and region is its own product, as on Eneba. Grouping by game needs a game id we don't have. |
| 2026-12-21 | Product rails are one horizontal row of fixed-width cards (200px, 150px on phones) with hover arrows and a "Show all" button, not a wrapping grid. | Matches eneba.com, where the cut-off last card shows the row scrolls. |
| 2026-12-21 | The footer follows Eneba's layout but links only to this app's pages and the repo. It has no newsletter form, social icons or review badges, and its legal line says the site is a demo not affiliated with Eneba. | Those parts would be fake: there is no newsletter backend or social account, and copying Eneba's Trustpilot score or company address would misrepresent the project. |
| 2026-12-21 | The product page shows only offers with stock, cheapest first, and re-sorts by seller rating in the browser. The buy box is the cheapest offer. | A product has at most a handful of offers, so one response covers the page. A sold-out product keeps its page (with "Out of stock") so old links don't break. |
| 2026-12-21 | Screenshots get a `product_images` table, seeded from Steam's `appdetails` API as URLs. Editions of one game repeat the same rows. | A gallery needs an order and a variable count. Sharing rows between editions needs a game id we don't have. |
| 2026-12-21 | Activation steps, region notes and the DLC notice live in Go (`catalog/activation.go`), not in the database. | They depend only on platform, region and type, like the display labels. |
| 2026-12-21 | "You might also like" ranks by shared genres, then same platform. | Eneba's "players also viewed" needs view tracking. Other editions of a game share all its genres, so region and platform alternatives come out near the top. |
| 2026-12-21 | The cart in `localStorage` holds only offer ids and quantities. `/cart` reads price and stock from `GET /api/offers?ids=`. | A stored price would go stale. Quantity is capped at the seller's stock and sold-out lines are left out of the total. |
| 2026-12-21 | `react-router` in data mode for client-side routing. | Several pages now exist, and this mode has scroll restoration built in. Consequence: the static host has to serve `index.html` for unknown paths. |
| 2026-12-21 | The product page is 1600px wide (1220px column, 350px buy box) while the header and other pages stay at 1200px. A page sets `--container-width` to widen everything inside it. | Measured from eneba.com, which does the same. |
| 2026-12-21 | The header's cart button opens a popover with the cart and a "View cart" button. It got its "Checkout now" button together with checkout. | Matches eneba.com. |
| 2026-12-22 | Icons are plain white line icons in eneba.com's style, the site's own set in `Icon.tsx`. No colored tiles or tints: tried and rejected. The one exception is Steam's own blue badge among the product page facts, as on eneba.com. Platform logos in `PlatformLogo.tsx` are copied from Simple Icons (CC0) instead of adding the package. | Matches eneba.com, and only eight logos are needed. Newer Simple Icons releases dropped Xbox and Nintendo Switch. |
| 2026-12-21 | Left out of the product and cart pages: reviews, cashback, wishlist counts, Trustpilot, payment logos, discount codes, donations. | Nothing backs them, so they would be fake. |
| 2026-12-22 | Sign-in with email and password, not Eneba's emailed link. No social logins. | Sending email to strangers needs a provider and a domain, and a reviewer whose email lands in spam couldn't get in. The other sign-in buttons would be dead; Google can be added later. |
| 2026-12-22 | Random session tokens in a `sessions` table instead of the JWT we first leaned towards. Sessions last 7 days. | Small scale and simplicity: one API and one database, so a lookup is cheap. Signing out really ends the session, and there is no signing secret to leak. Only the token's SHA-256 hash is stored. |
| 2026-12-22 | Passwords hashed with Argon2id at OWASP's minimum settings (`golang.org/x/crypto`), at most 4 at a time. | OWASP's first choice; bcrypt is for legacy systems. Each hash takes 19 MiB, so the cap keeps a burst of sign-ins from exhausting a free-tier server. |
| 2026-12-22 | The sign-in card says the site is a student demo, not the real Eneba. Keep it. | The page copies Eneba's look and logo and asks for a password, so without the note it would work as a phishing page. |
| 2026-12-22 | The account menu follows Eneba's layout but lists only Orders and Log out. The bold name is the part of the email before the @. | Balance, cashback, Enebium and wishlist have nothing behind them. Accounts have no username, and a made-up one would never appear anywhere else. |
| 2026-12-22 | Search matches words against a vocabulary table, with edit distance for typos (`fuzzystrmatch`). Replaces trigram similarity on `products.name`. | Every name ends in "Steam Key GLOBAL", which drowns out similarity on the whole name. Trigrams also miss short typos ("skirym") and can't know "gta 5" or "spiderman". A separate search engine would be another service to host. |
| 2026-12-22 | Typo correction runs only when the words as typed find nothing. | "war" should not also return everything one letter away. |
| 2026-12-22 | An unknown word gives no results, with best sellers below, instead of being ignored. | Showing The Witcher for "zelda wild" would look broken. |
| 2026-12-22 | Database connections set `random_page_cost=1.1` and `jit=off`. Keep them. | With the defaults Postgres skipped the search index: 926 ms instead of 9 ms for one step at 50,000 products. |
| 2026-12-22 | The store's search, filters, sort and page live in the URL. | Links can be shared and the back button works. |
| 2026-12-22 | The settings dialog has a country, a language and a currency. The country marks keys that won't activate there; the currency converts shown prices. Checkout charges euros and the cart says so. Language lists only English. | Every control does something real. Charging in other currencies would need stored prices per currency, and translating the site didn't fit the deadline. |
| 2026-12-22 | Exchange rates are fixed in `catalog/settings.go`, taken from the European Central Bank on the date the dialog shows. | They are only for display, and a live feed would be one more thing that can fail. |
| 2026-12-22 | "Europe" keys count as working in the United Kingdom. | Our own note says "Activates only in Europe". Real keys vary by publisher. |
| 2026-12-22 | The search panel, categories drawer, filter boxes and store header follow eneba.com. Product cards and the removable filter tags stay our own. | Paul compared both side by side and picked these. |
| 2026-12-22 | Payment on Stripe's hosted page, in our colors, instead of card fields inside our own page. | Paul's choice: less code, and card data never touches this site. The checkout page before it follows eneba.com. |
| 2026-12-22 | The buyer picks the method on our page, and the Stripe session allows only that one. | Matches eneba.com, and every radio button does something real. |
| 2026-12-22 | Only card and Klarna. Any method added later must confirm at once. | Bancontact and EPS worked but only serve Belgium and Austria. With a slow method, such as a SEPA debit, money could arrive days after the reservation ran out. |
| 2026-12-22 | One pending order per user, enforced by a unique index. A new checkout cancels the previous one. | Otherwise one account could reserve the whole stock without paying. |
| 2026-12-22 | No service fee, unlike eneba.com. | It would only make the price less honest. |
| 2026-12-22 | The API refuses to start with a live Stripe key. | The keys are made up, so it must never take real money. |
| 2026-12-22 | The checkout page says it is a student demo and not to enter a real card. Keep it. | It copies Eneba's look and asks for payment. |
| 2026-12-22 | The AI log export removes Stripe secrets and database passwords. | The logs are public, and a tool result could print one. |
| 2026-12-22 | The cart doesn't reserve keys; pressing Continue at checkout does. The cart says so, warns at low stock and offers another seller when one sells out. | Holding keys per cart would let people who never buy, or a script filling guest carts, make the store look sold out. |
| 2026-12-22 | Bought keys are blurred until the buyer clicks Show, and the blurred text is a stand-in. | Stops leaks in screenshots and streams. A blurred real key can sometimes be recovered from a picture. |
| 2026-12-22 | The wishlist is stored per account, and the product page shows its count to everyone. The account menu links to it. Replaces the two earlier decisions that left wishlists out. | It is backed by real data now. |
| 2026-12-22 | Wishlist counts are counted from `wishlist_items`, not kept in a column on `products`. | One source, so the number can't drift. An index on `product_id` keeps it cheap. |
| 2026-12-22 | The seed gives its 25 demo buyers wishlists. | Like the seeded orders behind best sellers: without them every count would be 0. |
| 2026-12-22 | No recommendations or "most wishlisted" list yet, and no "Notification settings" button. | The brief doesn't ask for recommendations, and we send no notifications. The data for a "most wishlisted" block is there. |
| 2026-12-23 | All three Railway services run in Europe West, not the default US region. | The visitors are in Europe, and the API and database have to stay in the same region to keep queries fast. |
| 2026-12-23 | The production database has no public address. Demo data was seeded through a temporary TCP proxy, since removed. | Only the API needs the database, over Railway's private network. |
| 2026-12-23 | On phones the buy box comes before the product facts, and it repeats the warning when a key won't work in the visitor's country. Keep the two together. | "Buy now" was below the first screen. With the facts moved under it, a buyer could otherwise miss a region lock. |
| 2026-12-23 | Scroll positions of pages opened from outside the app are saved per address (`scrollKey` in `App.tsx`). | React Router gives all of them the same key, so a page could open at the previous one's position, including the way back from Stripe. |
| 2026-12-23 | Below 930px the header is one 56px row like eneba.com's: menu, logo, search icon, wishlist, cart, account. Country and currency are in the footer there. | The old one took three rows and pushed the content down. The menu holds the categories and Deals. |
| 2026-12-23 | On Railway, `CORS_ORIGINS` and `FRONTEND_URL` reference the frontend service's domain instead of holding a URL. Redeploy the API after renaming that domain. | A renamed frontend would otherwise lose the API, and Stripe would send buyers to a dead address. |
