package catalog

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Execer is a Querier that can also change data.
type Execer interface {
	Querier
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

// WishlistStatus is what the wishlist button on a product shows.
type WishlistStatus struct {
	// Count is how many users have the product on their wishlist.
	Count int `json:"count"`
	// Wishlisted is whether the asking user is one of them; false for guests.
	Wishlisted bool `json:"wishlisted"`
}

// WishlistProduct is a card on the wishlist page. Sold-out products stay on
// the list, so unlike in ProductSummary the price can be missing.
type WishlistProduct struct {
	ProductSummary
	PriceCents *int `json:"priceCents"`
}

// ProductWishlistStatus returns the status of a product for a user (0 for a
// guest). It returns ErrNotFound if the slug is unknown.
func ProductWishlistStatus(ctx context.Context, db Querier, userID int64, slug string) (WishlistStatus, error) {
	rows, err := db.Query(ctx, `
		SELECT count(w.user_id), coalesce(bool_or(w.user_id = $1), false)
		FROM products p
		LEFT JOIN wishlist_items w ON w.product_id = p.id
		WHERE p.slug = $2
		GROUP BY p.id`, userID, slug)
	if err != nil {
		return WishlistStatus{}, fmt.Errorf("query wishlist status: %w", err)
	}
	status, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[WishlistStatus])
	if errors.Is(err, pgx.ErrNoRows) {
		return WishlistStatus{}, ErrNotFound
	}
	if err != nil {
		return WishlistStatus{}, fmt.Errorf("read wishlist status: %w", err)
	}
	return status, nil
}

// AddToWishlist puts a product on the user's wishlist, if it isn't there yet.
func AddToWishlist(ctx context.Context, db Execer, userID int64, slug string) (WishlistStatus, error) {
	_, err := db.Exec(ctx, `
		INSERT INTO wishlist_items (user_id, product_id)
		SELECT $1, id FROM products WHERE slug = $2
		ON CONFLICT DO NOTHING`, userID, slug)
	if err != nil {
		return WishlistStatus{}, fmt.Errorf("add to wishlist: %w", err)
	}
	return ProductWishlistStatus(ctx, db, userID, slug)
}

// RemoveFromWishlist takes a product off the user's wishlist, if it is there.
func RemoveFromWishlist(ctx context.Context, db Execer, userID int64, slug string) (WishlistStatus, error) {
	_, err := db.Exec(ctx, `
		DELETE FROM wishlist_items
		WHERE user_id = $1 AND product_id = (SELECT id FROM products WHERE slug = $2)`, userID, slug)
	if err != nil {
		return WishlistStatus{}, fmt.Errorf("remove from wishlist: %w", err)
	}
	return ProductWishlistStatus(ctx, db, userID, slug)
}

// Wishlist returns the user's wishlisted products, last added first.
func Wishlist(ctx context.Context, db Querier, userID int64) ([]WishlistProduct, error) {
	rows, err := db.Query(ctx, `
		WITH `+listedWhere("p.id IN (SELECT product_id FROM wishlist_items WHERE user_id = $1)", "0 AS score")+`
		SELECT p.id, p.slug, p.name, p.image_url, p.platform, p.region, p.type, l.price_cents, p.msrp_cents
		FROM wishlist_items w
		JOIN products p ON p.id = w.product_id
		LEFT JOIN listed l ON l.id = p.id
		WHERE w.user_id = $1
		ORDER BY w.created_at DESC, p.id DESC`, userID)
	if err != nil {
		return nil, fmt.Errorf("query wishlist: %w", err)
	}
	products, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (WishlistProduct, error) {
		var p WishlistProduct
		err := row.Scan(&p.ID, &p.Slug, &p.Name, &p.ImageURL, &p.Platform, &p.Region, &p.Type, &p.PriceCents, &p.MSRPCents)
		p.PlatformLabel = PlatformLabel(p.Platform)
		p.RegionLabel = RegionLabel(p.Region)
		return p, err
	})
	if err != nil {
		return nil, fmt.Errorf("read wishlist: %w", err)
	}
	return products, nil
}
