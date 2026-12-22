-- +goose Up

-- The Stripe page where a pending order can still be paid.
ALTER TABLE orders ADD COLUMN payment_url text;

-- A buyer has at most one unpaid order, so nobody can reserve key after key
-- without paying. Starting a new checkout cancels the previous one first.
CREATE UNIQUE INDEX orders_one_pending_per_user_idx ON orders (user_id) WHERE status = 'pending';

-- +goose Down
DROP INDEX orders_one_pending_per_user_idx;
ALTER TABLE orders DROP COLUMN payment_url;
