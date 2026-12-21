-- +goose Up

-- Screenshots for the product page gallery, in display order. The cover stays
-- on products.image_url. thumb_url is the small version for the thumbnail row.
CREATE TABLE product_images (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id bigint NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    image_url  text NOT NULL,
    thumb_url  text NOT NULL,
    position   integer NOT NULL,
    UNIQUE (product_id, position)
);

-- +goose Down
DROP TABLE product_images;
