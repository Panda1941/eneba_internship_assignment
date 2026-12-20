-- +goose Up

-- Sellers list offers for products. Rating is 0.00 to 5.00, as on Eneba.
CREATE TABLE sellers (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       text NOT NULL UNIQUE,
    rating     numeric(3, 2) NOT NULL CHECK (rating BETWEEN 0 AND 5),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- One row per product page. Platform and region live here, so
-- "Elden Ring Steam Key GLOBAL" and "Elden Ring Xbox Key EUROPE" are two products.
CREATE TABLE products (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug         text NOT NULL UNIQUE,
    name         text NOT NULL,
    description  text NOT NULL DEFAULT '',
    image_url    text NOT NULL,
    platform     text NOT NULL CHECK (platform IN ('steam', 'epic', 'gog', 'ea_app', 'ubisoft', 'xbox', 'psn', 'nintendo')),
    region       text NOT NULL CHECK (region IN ('global', 'europe', 'north_america', 'united_kingdom')),
    type         text NOT NULL CHECK (type IN ('game', 'dlc', 'gift_card', 'subscription')),
    release_date date,
    developer    text NOT NULL DEFAULT '',
    publisher    text NOT NULL DEFAULT '',
    genres       text[] NOT NULL DEFAULT '{}',
    -- Reference price. A product is a deal when its lowest offer is below it.
    msrp_cents   integer CHECK (msrp_cents > 0),
    created_at   timestamptz NOT NULL DEFAULT now()
);

-- Typo-tolerant search on product names (trigram similarity, pg_trgm from 00001).
CREATE INDEX products_name_trgm_idx ON products USING gin (name gin_trgm_ops);

-- One seller's price for one product. Catalog rows are never cascade-deleted:
-- sold keys and order history must survive, so a delete that would reach them fails.
CREATE TABLE offers (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id  bigint NOT NULL REFERENCES products (id),
    seller_id   bigint NOT NULL REFERENCES sellers (id),
    price_cents integer NOT NULL CHECK (price_cents > 0),
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (product_id, seller_id)
);

CREATE INDEX offers_seller_id_idx ON offers (seller_id);

-- The digital keys a seller has in stock for an offer. Stock is the count of
-- available keys. Checkout moves a key to reserved, payment moves it to sold.
CREATE TABLE keys (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    offer_id   bigint NOT NULL REFERENCES offers (id),
    code       text NOT NULL UNIQUE,
    status     text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'sold')),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Serves both the stock count and the SKIP LOCKED pick at checkout.
CREATE INDEX keys_offer_id_status_idx ON keys (offer_id, status);

CREATE TABLE users (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         text NOT NULL,
    password_hash text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);

-- Emails are unique regardless of case.
CREATE UNIQUE INDEX users_email_lower_idx ON users (lower(email));

-- pending: keys reserved, waiting for Stripe. paid: keys sold to the buyer.
-- cancelled: payment never came; its keys went back to available.
CREATE TABLE orders (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id           bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cancelled')),
    total_cents       integer NOT NULL CHECK (total_cents >= 0),
    stripe_session_id text UNIQUE,
    -- When a pending order's reservation runs out. Matches the Stripe session's expiry.
    expires_at        timestamptz NOT NULL,
    paid_at           timestamptz,
    created_at        timestamptz NOT NULL DEFAULT now(),
    CHECK ((status = 'paid') = (paid_at IS NOT NULL))
);

CREATE INDEX orders_user_id_idx ON orders (user_id, created_at DESC);
CREATE INDEX orders_pending_expires_at_idx ON orders (expires_at) WHERE status = 'pending';

-- One row per key bought: two copies are two rows. The price is copied at
-- purchase so old orders stay correct when a seller changes theirs.
-- key_id is cleared when a pending order is cancelled and its key released.
CREATE TABLE order_items (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id    bigint NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    offer_id    bigint NOT NULL REFERENCES offers (id),
    price_cents integer NOT NULL CHECK (price_cents > 0),
    key_id      bigint UNIQUE REFERENCES keys (id)
);

CREATE INDEX order_items_order_id_idx ON order_items (order_id);
CREATE INDEX order_items_offer_id_idx ON order_items (offer_id);

-- Homepage banner carousel. The text is baked into the images, as on Eneba:
-- a wide image for the active slide and a narrow one for the collapsed tile.
-- Clicking a slide opens link_url, an in-app path such as /products/elden-ring-steam-global.
CREATE TABLE banners (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title            text NOT NULL,
    image_url        text NOT NULL,
    image_narrow_url text NOT NULL,
    link_url         text NOT NULL,
    position         integer NOT NULL,
    active           boolean NOT NULL DEFAULT true,
    created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX banners_active_position_idx ON banners (position) WHERE active;

-- +goose Down
DROP TABLE banners;
DROP TABLE order_items;
DROP TABLE orders;
DROP TABLE users;
DROP TABLE keys;
DROP TABLE offers;
DROP TABLE products;
DROP TABLE sellers;
