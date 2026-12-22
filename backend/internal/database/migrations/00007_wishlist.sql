-- +goose Up

-- One row per product a user has on their wishlist. The count shown on a
-- product page is counted from these rows.
CREATE TABLE wishlist_items (
    user_id    bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    product_id bigint NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, product_id)
);

CREATE INDEX wishlist_items_product_id_idx ON wishlist_items (product_id);

-- +goose Down
DROP TABLE wishlist_items;
