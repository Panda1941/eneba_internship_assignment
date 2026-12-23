package catalog

import (
	"context"
	"fmt"
	"net/url"
	"reflect"
	"sync/atomic"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/config"
)

// seq makes unique values (key codes, emails) across all fixtures in a run.
var seq atomic.Int64

func nextSeq() int64 { return seq.Add(1) }

// beginTx connects to the test database and returns a transaction with every
// table emptied. The transaction is rolled back when the test ends, so nothing
// is committed and seed data is left alone. If the database is unreachable the
// test is skipped.
func beginTx(t *testing.T) pgx.Tx {
	t.Helper()
	ctx := t.Context()

	databaseURL := config.Load().DatabaseURL
	// TRUNCATE locks every table until rollback, so never run against a shared database.
	if u, err := url.Parse(databaseURL); err != nil || !isLocalHost(u.Hostname()) {
		t.Skip("skipping: DATABASE_URL is not a local database")
	}

	pool, err := pgxpool.New(ctx, databaseURL)
	if err != nil {
		t.Skipf("skipping: cannot create database pool: %v", err)
	}
	t.Cleanup(pool.Close)

	if err := pool.Ping(ctx); err != nil {
		t.Skipf("skipping: database not reachable (run docker compose up -d --wait): %v", err)
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatalf("begin transaction: %v", err)
	}
	// Cleanup runs after t.Context is cancelled, so roll back with a fresh context.
	t.Cleanup(func() { _ = tx.Rollback(context.Background()) })

	if _, err := tx.Exec(ctx, `TRUNCATE banners, wishlist_items, order_items, orders, sessions, users, keys, offers, product_images, products, search_vocabulary, sellers RESTART IDENTITY`); err != nil {
		t.Fatalf("truncate tables: %v", err)
	}
	return tx
}

func isLocalHost(host string) bool {
	return host == "localhost" || host == "127.0.0.1" || host == "::1"
}

func date(year int, month time.Month, day int) *time.Time {
	d := time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
	return &d
}

func intPtr(v int) *int { return &v }

func insertSeller(t *testing.T, tx pgx.Tx, name string) int64 {
	t.Helper()
	var id int64
	err := tx.QueryRow(t.Context(),
		`INSERT INTO sellers (name, rating) VALUES ($1, 4.50) RETURNING id`, name).Scan(&id)
	if err != nil {
		t.Fatalf("insert seller %s: %v", name, err)
	}
	return id
}

func insertProduct(t *testing.T, tx pgx.Tx, slug, platform, region, typ string, releaseDate *time.Time, msrp *int) int64 {
	t.Helper()
	var id int64
	err := tx.QueryRow(t.Context(), `
		INSERT INTO products (slug, name, image_url, platform, region, type, release_date, msrp_cents)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		RETURNING id`,
		slug, "Product "+slug, "https://img.test/"+slug+".jpg", platform, region, typ, releaseDate, msrp,
	).Scan(&id)
	if err != nil {
		t.Fatalf("insert product %s: %v", slug, err)
	}
	return id
}

// insertOffer creates an offer with availableKeys keys in status 'available'.
func insertOffer(t *testing.T, tx pgx.Tx, productID, sellerID int64, price, availableKeys int) int64 {
	t.Helper()
	var id int64
	err := tx.QueryRow(t.Context(),
		`INSERT INTO offers (product_id, seller_id, price_cents) VALUES ($1, $2, $3) RETURNING id`,
		productID, sellerID, price).Scan(&id)
	if err != nil {
		t.Fatalf("insert offer: %v", err)
	}
	insertKeys(t, tx, id, "available", availableKeys)
	return id
}

// insertKeys adds n keys with the given status ('available', 'reserved' or 'sold') to an offer.
func insertKeys(t *testing.T, tx pgx.Tx, offerID int64, status string, n int) {
	t.Helper()
	for range n {
		_, err := tx.Exec(t.Context(),
			`INSERT INTO keys (offer_id, code, status) VALUES ($1, $2, $3)`,
			offerID, fmt.Sprintf("TEST-KEY-%d", nextSeq()), status)
		if err != nil {
			t.Fatalf("insert %s key: %v", status, err)
		}
	}
}

// insertUser returns a new user id.
func insertUser(t *testing.T, tx pgx.Tx) int64 {
	t.Helper()
	var id int64
	err := tx.QueryRow(t.Context(),
		`INSERT INTO users (email, password_hash) VALUES ($1, 'x') RETURNING id`,
		fmt.Sprintf("user%d@example.test", nextSeq())).Scan(&id)
	if err != nil {
		t.Fatalf("insert user: %v", err)
	}
	return id
}

// insertOrder creates an order in the given status. paid_at is set only for
// 'paid' orders, to satisfy the schema's CHECK constraint.
func insertOrder(t *testing.T, tx pgx.Tx, userID int64, status string) int64 {
	t.Helper()
	var paidAt *time.Time
	if status == "paid" {
		now := time.Now()
		paidAt = &now
	}
	var id int64
	err := tx.QueryRow(t.Context(), `
		INSERT INTO orders (user_id, status, total_cents, expires_at, paid_at)
		VALUES ($1, $2, 0, $3, $4)
		RETURNING id`,
		userID, status, time.Now().Add(time.Hour), paidAt).Scan(&id)
	if err != nil {
		t.Fatalf("insert %s order: %v", status, err)
	}
	return id
}

// insertOrderItems adds n order items for one offer to an order.
func insertOrderItems(t *testing.T, tx pgx.Tx, orderID, offerID int64, n, price int) {
	t.Helper()
	for range n {
		_, err := tx.Exec(t.Context(),
			`INSERT INTO order_items (order_id, offer_id, price_cents) VALUES ($1, $2, $3)`,
			orderID, offerID, price)
		if err != nil {
			t.Fatalf("insert order item: %v", err)
		}
	}
}

func insertBanner(t *testing.T, tx pgx.Tx, title, imageURL, narrowURL, linkURL string, position int, active bool) {
	t.Helper()
	_, err := tx.Exec(t.Context(), `
		INSERT INTO banners (title, image_url, image_narrow_url, link_url, position, active)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		title, imageURL, narrowURL, linkURL, position, active)
	if err != nil {
		t.Fatalf("insert banner %s: %v", title, err)
	}
}

// listed adds a steam/global/game product with one offer that has one available key.
func listed(t *testing.T, tx pgx.Tx, sellerID int64, slug string, releaseDate *time.Time, msrp *int, price int) int64 {
	t.Helper()
	productID := insertProduct(t, tx, slug, "steam", "global", "game", releaseDate, msrp)
	insertOffer(t, tx, productID, sellerID, price, 1)
	return productID
}

func slugs(products []ProductSummary) []string {
	out := make([]string, 0, len(products))
	for _, p := range products {
		out = append(out, p.Slug)
	}
	return out
}

func TestLowestInStockPrice(t *testing.T) {
	tx := beginTx(t)
	ctx := t.Context()
	seller1 := insertSeller(t, tx, "seller-one")
	seller2 := insertSeller(t, tx, "seller-two")

	productID := insertProduct(t, tx, "split-price", "steam", "global", "game", date(2020, 1, 1), intPtr(1000))
	// Cheaper offer, but nothing in stock: only a sold key.
	offerA := insertOffer(t, tx, productID, seller1, 500, 0)
	insertKeys(t, tx, offerA, "sold", 1)
	// Dearer offer with stock: this is the price shown.
	insertOffer(t, tx, productID, seller2, 900, 2)

	deals, err := Deals(ctx, tx, 10)
	if err != nil {
		t.Fatalf("Deals: %v", err)
	}
	if len(deals) != 1 || deals[0].PriceCents != 900 {
		t.Errorf("Deals: got %+v, want one product with PriceCents 900", deals)
	}

	newReleases, err := NewReleases(ctx, tx, 10)
	if err != nil {
		t.Fatalf("NewReleases: %v", err)
	}
	if len(newReleases) != 1 || newReleases[0].PriceCents != 900 {
		t.Errorf("NewReleases: got %+v, want one product with PriceCents 900", newReleases)
	}
}

func TestProductWithoutStockIsHidden(t *testing.T) {
	tx := beginTx(t)
	ctx := t.Context()
	seller := insertSeller(t, tx, "seller")

	// A normal, listed product so the category list is not empty.
	listed(t, tx, seller, "in-stock", date(2020, 1, 1), intPtr(1000), 500)

	// Would be a best seller, a deal and a new release if it were listed.
	hidden := insertProduct(t, tx, "sold-out", "xbox", "global", "dlc", date(2020, 1, 1), intPtr(1000))
	offer := insertOffer(t, tx, hidden, seller, 500, 0)
	insertKeys(t, tx, offer, "sold", 1)
	insertKeys(t, tx, offer, "reserved", 1)
	buyer := insertUser(t, tx)
	order := insertOrder(t, tx, buyer, "paid")
	insertOrderItems(t, tx, order, offer, 1, 500)

	bestSellers, err := BestSellers(ctx, tx, 10)
	if err != nil {
		t.Fatalf("BestSellers: %v", err)
	}
	deals, err := Deals(ctx, tx, 10)
	if err != nil {
		t.Fatalf("Deals: %v", err)
	}
	newReleases, err := NewReleases(ctx, tx, 10)
	if err != nil {
		t.Fatalf("NewReleases: %v", err)
	}
	categories, err := Categories(ctx, tx)
	if err != nil {
		t.Fatalf("Categories: %v", err)
	}

	for name, got := range map[string][]string{
		"BestSellers": slugs(bestSellers),
		"Deals":       slugs(deals),
		"NewReleases": slugs(newReleases),
	} {
		if containsString(got, "sold-out") {
			t.Errorf("%s includes sold-out product: %v", name, got)
		}
	}

	want := []Category{
		{Kind: "type", Value: "game", Label: "Games", ProductCount: 1},
		{Kind: "platform", Value: "steam", Label: "Steam", ProductCount: 1},
	}
	if !reflect.DeepEqual(categories, want) {
		t.Errorf("Categories = %+v, want %+v", categories, want)
	}
}

func containsString(list []string, s string) bool {
	for _, v := range list {
		if v == s {
			return true
		}
	}
	return false
}

func TestDeals(t *testing.T) {
	tx := beginTx(t)
	seller := insertSeller(t, tx, "seller")
	release := date(2020, 1, 1)

	// 50% off, saves 500 cents.
	listed(t, tx, seller, "half-off", release, intPtr(1000), 500)
	// 20% off, saves 2000 cents: more cents saved, smaller discount.
	listed(t, tx, seller, "fifth-off", release, intPtr(10000), 8000)
	// Price equal to msrp: not a deal.
	listed(t, tx, seller, "full-price", release, intPtr(1000), 1000)
	// Price above msrp: not a deal.
	listed(t, tx, seller, "overpriced", release, intPtr(1000), 1200)
	// No msrp: not a deal.
	listed(t, tx, seller, "no-msrp", release, nil, 500)

	t.Run("discount order and exclusions", func(t *testing.T) {
		deals, err := Deals(t.Context(), tx, 10)
		if err != nil {
			t.Fatalf("Deals: %v", err)
		}
		want := []string{"half-off", "fifth-off"}
		if got := slugs(deals); !reflect.DeepEqual(got, want) {
			t.Fatalf("Deals slugs = %v, want %v", got, want)
		}
		if deals[0].MSRPCents == nil || *deals[0].MSRPCents != 1000 {
			t.Errorf("Deals[0].MSRPCents = %v, want 1000", deals[0].MSRPCents)
		}
	})

	t.Run("limit", func(t *testing.T) {
		deals, err := Deals(t.Context(), tx, 1)
		if err != nil {
			t.Fatalf("Deals: %v", err)
		}
		want := []string{"half-off"}
		if got := slugs(deals); !reflect.DeepEqual(got, want) {
			t.Fatalf("Deals(limit 1) slugs = %v, want %v", got, want)
		}
	})
}

func TestBestSellers(t *testing.T) {
	tx := beginTx(t)
	ctx := t.Context()
	seller := insertSeller(t, tx, "seller")
	release := date(2020, 1, 1)

	// Paid sales: 3.
	x := listed(t, tx, seller, "x-paid-3", release, nil, 500)
	// Paid sales: 4, the most.
	y := listed(t, tx, seller, "y-paid-4", release, nil, 500)
	// Only pending sales: excluded.
	z := listed(t, tx, seller, "z-pending-only", release, nil, 500)

	xOffer := offerIDForProduct(t, tx, x)
	yOffer := offerIDForProduct(t, tx, y)
	zOffer := offerIDForProduct(t, tx, z)

	buyer := insertUser(t, tx)
	paid := insertOrder(t, tx, buyer, "paid")
	insertOrderItems(t, tx, paid, xOffer, 3, 500)
	insertOrderItems(t, tx, paid, yOffer, 4, 500)

	// Pending and cancelled sales must not count. X would outrank Y if they did.
	pending := insertOrder(t, tx, buyer, "pending")
	insertOrderItems(t, tx, pending, xOffer, 10, 500)
	insertOrderItems(t, tx, pending, zOffer, 4, 500)
	cancelled := insertOrder(t, tx, buyer, "cancelled")
	insertOrderItems(t, tx, cancelled, xOffer, 10, 500)

	t.Run("counts paid sales only, most first", func(t *testing.T) {
		best, err := BestSellers(ctx, tx, 10)
		if err != nil {
			t.Fatalf("BestSellers: %v", err)
		}
		want := []string{"y-paid-4", "x-paid-3"}
		if got := slugs(best); !reflect.DeepEqual(got, want) {
			t.Fatalf("BestSellers slugs = %v, want %v", got, want)
		}
	})

	t.Run("limit", func(t *testing.T) {
		best, err := BestSellers(ctx, tx, 1)
		if err != nil {
			t.Fatalf("BestSellers: %v", err)
		}
		want := []string{"y-paid-4"}
		if got := slugs(best); !reflect.DeepEqual(got, want) {
			t.Fatalf("BestSellers(limit 1) slugs = %v, want %v", got, want)
		}
	})
}

// offerIDForProduct returns the single offer of a product that the helpers created.
func offerIDForProduct(t *testing.T, tx pgx.Tx, productID int64) int64 {
	t.Helper()
	var id int64
	if err := tx.QueryRow(t.Context(), `SELECT id FROM offers WHERE product_id = $1`, productID).Scan(&id); err != nil {
		t.Fatalf("find offer for product %d: %v", productID, err)
	}
	return id
}

func TestNewReleases(t *testing.T) {
	tx := beginTx(t)
	seller := insertSeller(t, tx, "seller")

	listed(t, tx, seller, "released-old", date(2020, 1, 1), nil, 500)
	listed(t, tx, seller, "released-recent", date(2024, 6, 1), nil, 500)
	future := time.Now().AddDate(1, 0, 0)
	listed(t, tx, seller, "future", &future, nil, 500)
	listed(t, tx, seller, "no-date", nil, nil, 500)

	t.Run("released only, newest first", func(t *testing.T) {
		releases, err := NewReleases(t.Context(), tx, 10)
		if err != nil {
			t.Fatalf("NewReleases: %v", err)
		}
		want := []string{"released-recent", "released-old"}
		if got := slugs(releases); !reflect.DeepEqual(got, want) {
			t.Fatalf("NewReleases slugs = %v, want %v", got, want)
		}
	})

	t.Run("limit", func(t *testing.T) {
		releases, err := NewReleases(t.Context(), tx, 1)
		if err != nil {
			t.Fatalf("NewReleases: %v", err)
		}
		want := []string{"released-recent"}
		if got := slugs(releases); !reflect.DeepEqual(got, want) {
			t.Fatalf("NewReleases(limit 1) slugs = %v, want %v", got, want)
		}
	})
}

func TestCategories(t *testing.T) {
	tx := beginTx(t)
	seller := insertSeller(t, tx, "seller")

	// Listed games: 2 (one steam, one psn).
	insertOffer(t, tx, insertProduct(t, tx, "game-steam", "steam", "global", "game", nil, nil), seller, 500, 1)
	insertOffer(t, tx, insertProduct(t, tx, "game-psn", "psn", "global", "game", nil, nil), seller, 500, 1)
	// Unlisted game on psn: must not count.
	insertOffer(t, tx, insertProduct(t, tx, "game-psn-sold-out", "psn", "global", "game", nil, nil), seller, 500, 0)
	// Listed gift cards: 3 (steam, psn, steam). More than games, so the
	// output only matches the fixed type order, not sorting by count.
	insertOffer(t, tx, insertProduct(t, tx, "gift-steam-eu", "steam", "europe", "gift_card", nil, nil), seller, 500, 1)
	insertOffer(t, tx, insertProduct(t, tx, "gift-psn", "psn", "global", "gift_card", nil, nil), seller, 500, 1)
	insertOffer(t, tx, insertProduct(t, tx, "gift-steam-na", "steam", "north_america", "gift_card", nil, nil), seller, 500, 1)
	// Unlisted dlc on xbox: zero listed products, so it is omitted.
	insertOffer(t, tx, insertProduct(t, tx, "dlc-xbox", "xbox", "global", "dlc", nil, nil), seller, 500, 0)

	categories, err := Categories(t.Context(), tx)
	if err != nil {
		t.Fatalf("Categories: %v", err)
	}
	want := []Category{
		{Kind: "type", Value: "game", Label: "Games", ProductCount: 2},
		{Kind: "type", Value: "gift_card", Label: "Gift cards", ProductCount: 3},
		{Kind: "platform", Value: "steam", Label: "Steam", ProductCount: 3},
		{Kind: "platform", Value: "psn", Label: "PlayStation", ProductCount: 2},
	}
	if !reflect.DeepEqual(categories, want) {
		t.Errorf("Categories = %+v\nwant %+v", categories, want)
	}
}

func TestProductSummaryLabels(t *testing.T) {
	tx := beginTx(t)
	seller := insertSeller(t, tx, "seller")
	insertOffer(t, tx, insertProduct(t, tx, "labelled", "steam", "europe", "game", date(2020, 1, 1), nil), seller, 500, 1)

	releases, err := NewReleases(t.Context(), tx, 10)
	if err != nil {
		t.Fatalf("NewReleases: %v", err)
	}
	if len(releases) != 1 {
		t.Fatalf("NewReleases returned %d products, want 1", len(releases))
	}
	p := releases[0]
	if p.PlatformLabel != "Steam" {
		t.Errorf("PlatformLabel = %q, want %q", p.PlatformLabel, "Steam")
	}
	if p.RegionLabel != "EUROPE" {
		t.Errorf("RegionLabel = %q, want %q", p.RegionLabel, "EUROPE")
	}
}

func TestActiveBanners(t *testing.T) {
	tx := beginTx(t)
	insertBanner(t, tx, "Second", "https://img.test/2.jpg", "https://img.test/2n.jpg", "/products/second", 2, true)
	insertBanner(t, tx, "First", "https://img.test/1.jpg", "https://img.test/1n.jpg", "/products/first", 1, true)
	insertBanner(t, tx, "Hidden", "https://img.test/h.jpg", "https://img.test/hn.jpg", "/products/hidden", 0, false)

	banners, err := ActiveBanners(t.Context(), tx)
	if err != nil {
		t.Fatalf("ActiveBanners: %v", err)
	}
	want := []Banner{
		{Title: "First", ImageURL: "https://img.test/1.jpg", ImageNarrowURL: "https://img.test/1n.jpg", LinkURL: "/products/first"},
		{Title: "Second", ImageURL: "https://img.test/2.jpg", ImageNarrowURL: "https://img.test/2n.jpg", LinkURL: "/products/second"},
	}
	if len(banners) != len(want) {
		t.Fatalf("ActiveBanners returned %d banners, want %d: %+v", len(banners), len(want), banners)
	}
	for i := range want {
		got := banners[i]
		got.ID = 0 // ID comes from the sequence; only the other fields are checked.
		if got != want[i] {
			t.Errorf("banner %d = %+v, want %+v", i, got, want[i])
		}
	}
}

func TestLabels(t *testing.T) {
	tests := []struct {
		name string
		got  string
		want string
	}{
		{"platform steam", PlatformLabel("steam"), "Steam"},
		{"platform psn", PlatformLabel("psn"), "PlayStation"},
		{"platform unknown falls back", PlatformLabel("ouya"), "ouya"},
		{"region europe", RegionLabel("europe"), "EUROPE"},
		{"region north america", RegionLabel("north_america"), "NORTH AMERICA"},
		{"region unknown falls back", RegionLabel("antarctica"), "antarctica"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if tt.got != tt.want {
				t.Errorf("got %q, want %q", tt.got, tt.want)
			}
		})
	}
}
