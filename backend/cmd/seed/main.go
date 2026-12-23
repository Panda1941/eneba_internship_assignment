// Command seed fills the database with demo sellers, products, offers, keys,
// paid orders (so best sellers has data), wishlists and homepage banners.
//
//	go run ./cmd/seed          # seeds an empty database, does nothing otherwise
//	go run ./cmd/seed -reset   # deletes all marketplace data first, users and orders included (local only)
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"math/rand/v2"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/config"
	"github.com/Panda1941/eneba_internship_assignment/backend/internal/database"
)

const (
	buyerCount = 25
	orderCount = 120
	// wishlistPicks is per buyer; picking the same product twice counts once.
	wishlistPicks = 15

	screenshotBase = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/"
)

func main() {
	reset := flag.Bool("reset", false, "delete all existing marketplace data before seeding")
	flag.Parse()

	if err := run(*reset); err != nil {
		slog.Error("seed failed", "error", err)
		os.Exit(1)
	}
}

func run(reset bool) error {
	ctx := context.Background()
	cfg := config.Load()

	if reset && !isLocal(cfg.DatabaseURL) {
		return errors.New("-reset only runs against a local database; it deletes every user and order")
	}

	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	if err := database.Migrate(pool); err != nil {
		return err
	}

	return pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if reset {
			if _, err := tx.Exec(ctx, `TRUNCATE banners, wishlist_items, order_items, orders, sessions, users, keys, offers, product_images, products, search_vocabulary, sellers RESTART IDENTITY`); err != nil {
				return fmt.Errorf("truncate tables: %w", err)
			}
		} else {
			var exists bool
			if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM products)`).Scan(&exists); err != nil {
				return fmt.Errorf("check for products: %w", err)
			}
			if exists {
				slog.Info("database already has products, nothing seeded (use -reset to start over)")
				return nil
			}
		}

		s := seeder{tx: tx, rng: rand.New(rand.NewPCG(2027, 1))}
		return s.seed(ctx)
	})
}

// isLocal reports whether the database URL points at this machine.
func isLocal(databaseURL string) bool {
	u, err := url.Parse(databaseURL)
	if err != nil {
		return false
	}
	host := u.Hostname()
	return host == "localhost" || host == "127.0.0.1" || host == "::1"
}

type seeder struct {
	tx  pgx.Tx
	rng *rand.Rand
}

// product is a seeded product with what the order step needs to know.
type product struct {
	id         int64
	popularity int
	offerIDs   []int64
}

func (s *seeder) seed(ctx context.Context) error {
	sellerIDs, err := s.insertSellers(ctx)
	if err != nil {
		return err
	}
	products, err := s.insertCatalog(ctx, sellerIDs)
	if err != nil {
		return err
	}
	keyCount, err := s.insertKeys(ctx, products)
	if err != nil {
		return err
	}
	sold, err := s.insertOrders(ctx, products)
	if err != nil {
		return err
	}
	if err := s.insertBanners(ctx); err != nil {
		return err
	}
	if err := s.insertWishlists(ctx, products); err != nil {
		return err
	}

	slog.Info("seeded",
		"sellers", len(sellerIDs), "products", len(products),
		"keys", keyCount, "orders", orderCount, "keys_sold", sold, "banners", len(banners))
	return nil
}

func (s *seeder) insertSellers(ctx context.Context) ([]int64, error) {
	ids := make([]int64, 0, len(sellers))
	for _, sl := range sellers {
		var id int64
		err := s.tx.QueryRow(ctx,
			`INSERT INTO sellers (name, rating) VALUES ($1, $2) RETURNING id`,
			sl.name, sl.rating).Scan(&id)
		if err != nil {
			return nil, fmt.Errorf("insert seller %s: %w", sl.name, err)
		}
		ids = append(ids, id)
	}
	return ids, nil
}

// insertCatalog inserts one product per game edition, and 2 to 5 seller
// offers for each, priced below the reference price.
func (s *seeder) insertCatalog(ctx context.Context, sellerIDs []int64) ([]product, error) {
	var products []product
	for _, g := range games {
		release, err := time.Parse(time.DateOnly, g.releaseDate)
		if err != nil {
			return nil, fmt.Errorf("parse release date of %s: %w", g.slug, err)
		}
		image := fmt.Sprintf("https://cdn.cloudflare.steamstatic.com/steam/apps/%d/library_600x900.jpg", g.steamAppID)
		if g.landscape {
			image = fmt.Sprintf("https://cdn.cloudflare.steamstatic.com/steam/apps/%d/header.jpg", g.steamAppID)
		}

		for _, e := range g.editions {
			p := product{popularity: e.popularity}
			err := s.tx.QueryRow(ctx, `
				INSERT INTO products (slug, name, description, image_url, platform, region, type,
				                      release_date, developer, publisher, genres, msrp_cents)
				VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
				RETURNING id`,
				productSlug(g.slug, e), productName(g.name, e), g.description, image,
				e.platform, e.region, g.typ, release, g.developer, g.publisher, g.genres, e.msrpCents,
			).Scan(&p.id)
			if err != nil {
				return nil, fmt.Errorf("insert product %s: %w", productSlug(g.slug, e), err)
			}

			if err := s.insertScreenshots(ctx, p.id, g.steamAppID); err != nil {
				return nil, err
			}

			// About one product in five sells at full price or above, so not
			// every product is a deal. The rest sell at 45% to 95% of it.
			fullPrice := s.rng.IntN(5) == 0
			offerSellers := s.pick(sellerIDs, 2+s.rng.IntN(4))
			for _, sellerID := range offerSellers {
				percent := 45 + s.rng.IntN(51)
				if fullPrice {
					percent = 100 + s.rng.IntN(11)
				}
				// Prices end in 9 cents, like real shop prices.
				price := e.msrpCents*percent/100/10*10 + 9
				var offerID int64
				err := s.tx.QueryRow(ctx,
					`INSERT INTO offers (product_id, seller_id, price_cents) VALUES ($1, $2, $3) RETURNING id`,
					p.id, sellerID, price).Scan(&offerID)
				if err != nil {
					return nil, fmt.Errorf("insert offer: %w", err)
				}
				p.offerIDs = append(p.offerIDs, offerID)
			}
			products = append(products, p)
		}
	}
	return products, nil
}

func (s *seeder) insertScreenshots(ctx context.Context, productID int64, steamAppID int) error {
	for i, path := range screenshots[steamAppID] {
		_, err := s.tx.Exec(ctx, `
			INSERT INTO product_images (product_id, image_url, thumb_url, position)
			VALUES ($1, $2, $3, $4)`,
			productID, screenshotBase+path+".1920x1080.jpg", screenshotBase+path+".600x338.jpg", i+1)
		if err != nil {
			return fmt.Errorf("insert screenshot: %w", err)
		}
	}
	return nil
}

// insertKeys gives each offer some stock. Roughly one offer in eight has
// none, so out-of-stock offers exist to test against.
func (s *seeder) insertKeys(ctx context.Context, products []product) (int, error) {
	var rows [][]any
	for _, p := range products {
		for _, offerID := range p.offerIDs {
			if s.rng.IntN(8) == 0 {
				continue
			}
			// Popular products get more stock, so seeded orders don't drain them.
			n := 5 + s.rng.IntN(15) + p.popularity*3
			for range n {
				rows = append(rows, []any{offerID, s.keyCode()})
			}
		}
	}
	_, err := s.tx.CopyFrom(ctx, pgx.Identifier{"keys"}, []string{"offer_id", "code"}, pgx.CopyFromRows(rows))
	if err != nil {
		return 0, fmt.Errorf("insert keys: %w", err)
	}
	return len(rows), nil
}

// insertOrders creates seed buyers and paid orders spread over the last 30
// days. Products are picked by popularity, so best sellers has a clear order.
func (s *seeder) insertOrders(ctx context.Context, products []product) (int, error) {
	userIDs := make([]int64, 0, buyerCount)
	for i := 1; i <= buyerCount; i++ {
		var id int64
		// "!" is not a valid password hash, so seed buyers can never sign in.
		err := s.tx.QueryRow(ctx,
			`INSERT INTO users (email, password_hash) VALUES ($1, '!') RETURNING id`,
			fmt.Sprintf("buyer%02d@seed.invalid", i)).Scan(&id)
		if err != nil {
			return 0, fmt.Errorf("insert seed buyer: %w", err)
		}
		userIDs = append(userIDs, id)
	}

	totalWeight := 0
	for _, p := range products {
		totalWeight += p.popularity
	}

	sold := 0
	for n := range orderCount {
		paidAt := time.Now().Add(-time.Duration(s.rng.IntN(30*24*60)) * time.Minute)
		var orderID int64
		err := s.tx.QueryRow(ctx, `
			INSERT INTO orders (user_id, status, total_cents, stripe_session_id, expires_at, paid_at, created_at)
			VALUES ($1, 'paid', 0, $2, $3::timestamptz + interval '30 minutes', $3, $3)
			RETURNING id`,
			userIDs[s.rng.IntN(len(userIDs))], fmt.Sprintf("seed_%d", n+1), paidAt,
		).Scan(&orderID)
		if err != nil {
			return 0, fmt.Errorf("insert order: %w", err)
		}

		items := 1 + s.rng.IntN(3)
		for range items {
			p := s.weightedProduct(products, totalWeight)
			ok, err := s.sellCheapestKey(ctx, orderID, p)
			if err != nil {
				return 0, err
			}
			if ok {
				sold++
			}
		}

		_, err = s.tx.Exec(ctx, `
			UPDATE orders SET total_cents = (SELECT COALESCE(SUM(price_cents), 0) FROM order_items WHERE order_id = $1)
			WHERE id = $1`, orderID)
		if err != nil {
			return 0, fmt.Errorf("set order total: %w", err)
		}
	}

	// An order whose every pick was out of stock has no items; drop it.
	if _, err := s.tx.Exec(ctx, `DELETE FROM orders o WHERE NOT EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.id)`); err != nil {
		return 0, fmt.Errorf("delete empty orders: %w", err)
	}
	return sold, nil
}

// sellCheapestKey sells one key from the product's cheapest offer with stock,
// the way a buyer usually picks. It reports false when nothing is in stock.
func (s *seeder) sellCheapestKey(ctx context.Context, orderID int64, p product) (bool, error) {
	var keyID, offerID int64
	var price int
	err := s.tx.QueryRow(ctx, `
		UPDATE keys SET status = 'sold'
		WHERE id = (
			SELECT k.id FROM keys k JOIN offers o ON o.id = k.offer_id
			WHERE o.product_id = $1 AND k.status = 'available'
			ORDER BY o.price_cents, k.id
			LIMIT 1
		)
		RETURNING id, offer_id, (SELECT price_cents FROM offers WHERE id = keys.offer_id)`,
		p.id).Scan(&keyID, &offerID, &price)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("sell key: %w", err)
	}

	_, err = s.tx.Exec(ctx,
		`INSERT INTO order_items (order_id, offer_id, price_cents, key_id) VALUES ($1, $2, $3, $4)`,
		orderID, offerID, price, keyID)
	if err != nil {
		return false, fmt.Errorf("insert order item: %w", err)
	}
	return true, nil
}

func (s *seeder) insertBanners(ctx context.Context) error {
	for i, b := range banners {
		_, err := s.tx.Exec(ctx, `
			INSERT INTO banners (title, image_url, image_narrow_url, link_url, position)
			VALUES ($1, $2, $3, $4, $5)`,
			b.title,
			fmt.Sprintf("https://cdn.cloudflare.steamstatic.com/steam/apps/%d/library_hero.jpg", b.steamAppID),
			fmt.Sprintf("https://cdn.cloudflare.steamstatic.com/steam/apps/%d/library_600x900.jpg", b.steamAppID),
			"/products/"+b.productSlug,
			i+1)
		if err != nil {
			return fmt.Errorf("insert banner %s: %w", b.title, err)
		}
	}
	return nil
}

// insertWishlists puts products on the seed buyers' wishlists. Popular ones are
// picked more often, so the counts differ between products.
func (s *seeder) insertWishlists(ctx context.Context, products []product) error {
	rows, err := s.tx.Query(ctx, `SELECT id FROM users WHERE email LIKE '%@seed.invalid' ORDER BY id`)
	if err != nil {
		return fmt.Errorf("query seed buyers: %w", err)
	}
	userIDs, err := pgx.CollectRows(rows, pgx.RowTo[int64])
	if err != nil {
		return fmt.Errorf("read seed buyers: %w", err)
	}
	totalWeight := 0
	for _, p := range products {
		totalWeight += p.popularity
	}
	for _, userID := range userIDs {
		for range wishlistPicks {
			_, err := s.tx.Exec(ctx, `
				INSERT INTO wishlist_items (user_id, product_id) VALUES ($1, $2)
				ON CONFLICT DO NOTHING`,
				userID, s.weightedProduct(products, totalWeight).id)
			if err != nil {
				return fmt.Errorf("insert wishlist item: %w", err)
			}
		}
	}
	return nil
}

func (s *seeder) weightedProduct(products []product, totalWeight int) product {
	n := s.rng.IntN(totalWeight)
	for _, p := range products {
		n -= p.popularity
		if n < 0 {
			return p
		}
	}
	return products[len(products)-1]
}

// pick returns n distinct elements of ids in random order.
func (s *seeder) pick(ids []int64, n int) []int64 {
	shuffled := append([]int64(nil), ids...)
	s.rng.Shuffle(len(shuffled), func(i, j int) { shuffled[i], shuffled[j] = shuffled[j], shuffled[i] })
	return shuffled[:min(n, len(shuffled))]
}

// keyCode returns a fake key in the common XXXXX-XXXXX-XXXXX format.
func (s *seeder) keyCode() string {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	var b strings.Builder
	for i := range 15 {
		if i > 0 && i%5 == 0 {
			b.WriteByte('-')
		}
		b.WriteByte(alphabet[s.rng.IntN(len(alphabet))])
	}
	return b.String()
}

var platformLabels = map[string]string{
	"steam": "Steam", "epic": "Epic Games", "gog": "GOG.com", "ea_app": "EA App",
	"ubisoft": "Ubisoft Connect", "xbox": "Xbox Live", "psn": "PSN", "nintendo": "Nintendo eShop",
}

var regionLabels = map[string]string{
	"global": "GLOBAL", "europe": "EUROPE", "north_america": "NORTH AMERICA", "united_kingdom": "UNITED KINGDOM",
}

// productName follows Eneba's titles, e.g. "Elden Ring Steam Key GLOBAL".
func productName(name string, e edition) string {
	return fmt.Sprintf("%s %s Key %s", name, platformLabels[e.platform], regionLabels[e.region])
}

func productSlug(gameSlug string, e edition) string {
	return gameSlug + "-" + e.platform + "-" + strings.ReplaceAll(e.region, "_", "-")
}
