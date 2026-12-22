package catalog

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

// ErrNotFound means no product has the requested slug.
var ErrNotFound = errors.New("product not found")

// ProductDetail is everything the product page shows about one product. Unlike
// the listings, it also covers products with no stock: Offers is then empty.
type ProductDetail struct {
	ID            int64        `json:"id"`
	Slug          string       `json:"slug"`
	Name          string       `json:"name"`
	Description   string       `json:"description"`
	ImageURL      string       `json:"imageUrl"`
	Platform      string       `json:"platform"`
	PlatformLabel string       `json:"platformLabel"`
	Region        string       `json:"region"`
	RegionLabel   string       `json:"regionLabel"`
	Type          string       `json:"type"`
	TypeLabel     string       `json:"typeLabel"`
	ReleaseDate   *string      `json:"releaseDate"` // YYYY-MM-DD
	Developer     string       `json:"developer"`
	Publisher     string       `json:"publisher"`
	Genres        []string     `json:"genres"`
	MSRPCents     *int         `json:"msrpCents"`
	Screenshots   []Screenshot `json:"screenshots"`
	Activation    Activation   `json:"activation"`
	Offers        []Offer      `json:"offers"`
}

type Screenshot struct {
	ImageURL string `json:"imageUrl"`
	ThumbURL string `json:"thumbUrl"`
}

type Seller struct {
	ID     int64   `json:"id"`
	Name   string  `json:"name"`
	Rating float64 `json:"rating"` // 0 to 5
}

// Offer is one seller's price for a product. Stock is how many keys a buyer can get now.
type Offer struct {
	ID         int64  `json:"id"`
	Seller     Seller `json:"seller"`
	PriceCents int    `json:"priceCents"`
	Stock      int    `json:"stock"`
}

// ProductBySlug returns the product with its screenshots and its in-stock
// offers, cheapest first. It returns ErrNotFound if the slug is unknown.
func ProductBySlug(ctx context.Context, db Querier, slug string) (ProductDetail, error) {
	rows, err := db.Query(ctx, `
		SELECT id, slug, name, description, image_url, platform, region, type,
		       release_date, developer, publisher, genres, msrp_cents
		FROM products
		WHERE slug = $1`, slug)
	if err != nil {
		return ProductDetail{}, fmt.Errorf("query product: %w", err)
	}
	p, err := pgx.CollectExactlyOneRow(rows, func(row pgx.CollectableRow) (ProductDetail, error) {
		var p ProductDetail
		var release *time.Time
		err := row.Scan(&p.ID, &p.Slug, &p.Name, &p.Description, &p.ImageURL, &p.Platform, &p.Region, &p.Type,
			&release, &p.Developer, &p.Publisher, &p.Genres, &p.MSRPCents)
		if release != nil {
			date := release.Format(time.DateOnly)
			p.ReleaseDate = &date
		}
		return p, err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return ProductDetail{}, ErrNotFound
	}
	if err != nil {
		return ProductDetail{}, fmt.Errorf("read product: %w", err)
	}
	p.PlatformLabel = PlatformLabel(p.Platform)
	p.RegionLabel = RegionLabel(p.Region)
	p.TypeLabel = TypeLabel(p.Type)
	p.Activation = ActivationFor(p.Platform, p.Region, p.Type)

	if p.Screenshots, err = screenshots(ctx, db, p.ID); err != nil {
		return ProductDetail{}, err
	}
	if p.Offers, err = inStockOffers(ctx, db, p.ID); err != nil {
		return ProductDetail{}, err
	}
	return p, nil
}

func screenshots(ctx context.Context, db Querier, productID int64) ([]Screenshot, error) {
	rows, err := db.Query(ctx, `
		SELECT image_url, thumb_url
		FROM product_images
		WHERE product_id = $1
		ORDER BY position`, productID)
	if err != nil {
		return nil, fmt.Errorf("query screenshots: %w", err)
	}
	images, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Screenshot])
	if err != nil {
		return nil, fmt.Errorf("read screenshots: %w", err)
	}
	return images, nil
}

func inStockOffers(ctx context.Context, db Querier, productID int64) ([]Offer, error) {
	rows, err := db.Query(ctx, `
		SELECT o.id, s.id, s.name, s.rating, o.price_cents, count(*) AS stock
		FROM offers o
		JOIN sellers s ON s.id = o.seller_id
		JOIN keys k ON k.offer_id = o.id AND k.status = 'available'
		WHERE o.product_id = $1
		GROUP BY o.id, s.id
		ORDER BY o.price_cents, s.rating DESC, o.id`, productID)
	if err != nil {
		return nil, fmt.Errorf("query offers: %w", err)
	}
	offers, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Offer, error) {
		var o Offer
		err := row.Scan(&o.ID, &o.Seller.ID, &o.Seller.Name, &o.Seller.Rating, &o.PriceCents, &o.Stock)
		return o, err
	})
	if err != nil {
		return nil, fmt.Errorf("read offers: %w", err)
	}
	return offers, nil
}

// RelatedProducts returns listed products that share a genre with the given
// one: most shared genres first, then the same platform. Other editions of the
// same game share every genre, so they come out near the top.
func RelatedProducts(ctx context.Context, db Querier, slug string, limit int) ([]ProductSummary, error) {
	return querySummaries(ctx, db, "related products", `
		WITH `+listedProducts+`,
		current AS (SELECT id, platform, genres FROM products WHERE slug = $1)
		SELECT `+summaryColumns+`
		FROM listed l
		JOIN products p ON p.id = l.id
		JOIN current c ON c.id <> l.id AND p.genres && c.genres
		ORDER BY cardinality(ARRAY(SELECT unnest(p.genres) INTERSECT SELECT unnest(c.genres))) DESC,
		         (l.platform = c.platform) DESC, l.id
		LIMIT $2`, slug, limit)
}

// CartOffer is an offer with the product it sells, as a cart line shows it.
type CartOffer struct {
	Offer
	Product ProductSummary `json:"product"`
	// Alternative is the cheapest other seller with stock, for when this one
	// sells out. Offers that were asked for too are already in the cart.
	Alternative *AlternativeOffer `json:"alternative"`
}

type AlternativeOffer struct {
	ID         int64  `json:"id"`
	SellerName string `json:"sellerName"`
	PriceCents int    `json:"priceCents"`
}

// OffersByID returns the current price and stock of the given offers. Offers
// with no stock are included with Stock 0; unknown ids are left out.
func OffersByID(ctx context.Context, db Querier, ids []int64) ([]CartOffer, error) {
	rows, err := db.Query(ctx, `
		SELECT o.id, s.id, s.name, s.rating, o.price_cents,
		       (SELECT count(*) FROM keys k WHERE k.offer_id = o.id AND k.status = 'available'),
		       p.id, p.slug, p.name, p.image_url, p.platform, p.region, p.type, p.msrp_cents,
		       alt.id, alt.name, alt.price_cents
		FROM offers o
		JOIN sellers s ON s.id = o.seller_id
		JOIN products p ON p.id = o.product_id
		LEFT JOIN LATERAL (
			SELECT o2.id, s2.name, o2.price_cents
			FROM offers o2
			JOIN sellers s2 ON s2.id = o2.seller_id
			WHERE o2.product_id = o.product_id AND o2.id <> ALL($1)
			  AND EXISTS (SELECT FROM keys k WHERE k.offer_id = o2.id AND k.status = 'available')
			ORDER BY o2.price_cents, s2.rating DESC, o2.id
			LIMIT 1
		) alt ON true
		WHERE o.id = ANY($1)
		ORDER BY o.id`, ids)
	if err != nil {
		return nil, fmt.Errorf("query offers by id: %w", err)
	}
	offers, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (CartOffer, error) {
		var o CartOffer
		p := &o.Product
		var altID *int64
		var altSeller *string
		var altPrice *int
		err := row.Scan(&o.ID, &o.Seller.ID, &o.Seller.Name, &o.Seller.Rating, &o.PriceCents, &o.Stock,
			&p.ID, &p.Slug, &p.Name, &p.ImageURL, &p.Platform, &p.Region, &p.Type, &p.MSRPCents,
			&altID, &altSeller, &altPrice)
		if altID != nil {
			o.Alternative = &AlternativeOffer{ID: *altID, SellerName: *altSeller, PriceCents: *altPrice}
		}
		p.PriceCents = o.PriceCents
		p.PlatformLabel = PlatformLabel(p.Platform)
		p.RegionLabel = RegionLabel(p.Region)
		return o, err
	})
	if err != nil {
		return nil, fmt.Errorf("read offers by id: %w", err)
	}
	return offers, nil
}
