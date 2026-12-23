// Package catalog reads products for the storefront. A product is listed only
// while at least one of its offers has an available key, and its price is the
// lowest price among those in-stock offers.
package catalog

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// Querier is what the queries need: a pool, a connection or a transaction.
type Querier interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

// ProductSummary is a product as a card shows it.
type ProductSummary struct {
	ID            int64  `json:"id"`
	Slug          string `json:"slug"`
	Name          string `json:"name"`
	ImageURL      string `json:"imageUrl"`
	Platform      string `json:"platform"`
	PlatformLabel string `json:"platformLabel"`
	Region        string `json:"region"`
	RegionLabel   string `json:"regionLabel"`
	Type          string `json:"type"`
	// PriceCents is the lowest in-stock offer.
	PriceCents int `json:"priceCents"`
	// MSRPCents is the reference price, if the product has one.
	MSRPCents *int `json:"msrpCents"`
}

// listedProducts is every product with stock, priced at its cheapest in-stock offer.
var listedProducts = listedWhere("true", "0 AS score")

// listedWhere is listedProducts limited to products p matching a condition,
// with extra columns.
func listedWhere(condition, columns string) string {
	return `
	listed AS (
		SELECT p.id, p.slug, p.name, p.image_url, p.platform, p.region, p.type,
		       p.release_date, p.msrp_cents, MIN(o.price_cents) AS price_cents, ` + columns + `
		FROM products p
		JOIN offers o ON o.product_id = p.id
		WHERE EXISTS (SELECT 1 FROM keys k WHERE k.offer_id = o.id AND k.status = 'available')
		  AND ` + condition + `
		GROUP BY p.id
	)`
}

// sales counts the keys of each product sold in paid orders.
const sales = `
	sales AS (
		SELECT o.product_id, count(*) AS sold
		FROM order_items oi
		JOIN orders ord ON ord.id = oi.order_id
		JOIN offers o ON o.id = oi.offer_id
		WHERE ord.status = 'paid'
		GROUP BY o.product_id
	)`

const summaryColumns = `l.id, l.slug, l.name, l.image_url, l.platform, l.region, l.type, l.price_cents, l.msrp_cents`

// BestSellers returns the listed products with the most keys sold in paid orders.
func BestSellers(ctx context.Context, db Querier, limit int) ([]ProductSummary, error) {
	return querySummaries(ctx, db, "best sellers", `
		WITH `+listedProducts+`,
		`+sales+`
		SELECT `+summaryColumns+`
		FROM listed l
		JOIN sales s ON s.product_id = l.id
		ORDER BY s.sold DESC, l.id
		LIMIT $1`, limit)
}

// Deals returns listed products priced below their reference price, biggest discount first.
func Deals(ctx context.Context, db Querier, limit int) ([]ProductSummary, error) {
	return querySummaries(ctx, db, "deals", `
		WITH `+listedProducts+`
		SELECT `+summaryColumns+`
		FROM listed l
		WHERE l.msrp_cents IS NOT NULL AND l.price_cents < l.msrp_cents
		ORDER BY (l.msrp_cents - l.price_cents)::numeric / l.msrp_cents DESC, l.id
		LIMIT $1`, limit)
}

// NewReleases returns listed products already released, newest first.
func NewReleases(ctx context.Context, db Querier, limit int) ([]ProductSummary, error) {
	return querySummaries(ctx, db, "new releases", `
		WITH `+listedProducts+`
		SELECT `+summaryColumns+`
		FROM listed l
		WHERE l.release_date <= current_date
		ORDER BY l.release_date DESC, l.id
		LIMIT $1`, limit)
}

func querySummaries(ctx context.Context, db Querier, what, sql string, args ...any) ([]ProductSummary, error) {
	rows, err := db.Query(ctx, sql, args...)
	if err != nil {
		return nil, fmt.Errorf("query %s: %w", what, err)
	}
	products, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (ProductSummary, error) {
		var p ProductSummary
		err := row.Scan(&p.ID, &p.Slug, &p.Name, &p.ImageURL, &p.Platform, &p.Region, &p.Type, &p.PriceCents, &p.MSRPCents)
		p.PlatformLabel = PlatformLabel(p.Platform)
		p.RegionLabel = RegionLabel(p.Region)
		return p, err
	})
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", what, err)
	}
	return products, nil
}

// Category is a platform or product type with how many listed products it has.
type Category struct {
	// Kind is "type" or "platform"; with Value it forms the store filter.
	Kind         string `json:"kind"`
	Value        string `json:"value"`
	Label        string `json:"label"`
	ProductCount int    `json:"productCount"`
}

// Categories returns the product types, then the platforms, that have listed
// products, in the fixed order of types and platforms below.
func Categories(ctx context.Context, db Querier) ([]Category, error) {
	rows, err := db.Query(ctx, `
		WITH `+listedProducts+`
		SELECT 'type', type, count(*) FROM listed GROUP BY type
		UNION ALL
		SELECT 'platform', platform, count(*) FROM listed GROUP BY platform`)
	if err != nil {
		return nil, fmt.Errorf("query categories: %w", err)
	}
	counts := map[[2]string]int{}
	var kind, value string
	var count int
	_, err = pgx.ForEachRow(rows, []any{&kind, &value, &count}, func() error {
		counts[[2]string{kind, value}] = count
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("read categories: %w", err)
	}

	var categories []Category
	add := func(kind string, options []option) {
		for _, o := range options {
			if n := counts[[2]string{kind, o.value}]; n > 0 {
				categories = append(categories, Category{Kind: kind, Value: o.value, Label: o.label, ProductCount: n})
			}
		}
	}
	add("type", types)
	add("platform", platforms)
	return categories, nil
}
