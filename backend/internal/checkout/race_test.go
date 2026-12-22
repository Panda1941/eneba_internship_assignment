package checkout

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/auth"
	"github.com/Panda1941/eneba_internship_assignment/backend/internal/config"
	"github.com/Panda1941/eneba_internship_assignment/backend/internal/database"
)

// Buyers only race when each has a connection of their own, so unlike the other
// tests this one can't run in a single rolled-back transaction. It gets its own
// database, dropped at the end.
func raceDB(t *testing.T) *pgxpool.Pool {
	databaseURL := config.Load().DatabaseURL
	u, err := url.Parse(databaseURL)
	if err != nil || (u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1" && u.Hostname() != "::1") {
		t.Skip("skipping: DATABASE_URL is not a local database")
	}
	ctx := context.Background()
	admin, err := pgx.Connect(ctx, databaseURL)
	if err != nil {
		t.Skipf("skipping: database not reachable (run docker compose up -d --wait): %v", err)
	}
	t.Cleanup(func() { _ = admin.Close(ctx) })

	name := fmt.Sprintf("eneba_race_test_%d", time.Now().UnixNano())
	if _, err := admin.Exec(ctx, `CREATE DATABASE `+name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := admin.Exec(ctx, `DROP DATABASE `+name+` WITH (FORCE)`); err != nil {
			t.Errorf("drop test database: %v", err)
		}
	})
	u.Path = "/" + name
	query := u.Query()
	query.Set("pool_max_conns", "10")
	u.RawQuery = query.Encode()
	pool, err := database.Connect(ctx, u.String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	if err := database.Migrate(pool); err != nil {
		t.Fatal(err)
	}
	return pool
}

func TestBuyersRaceForTheLastKey(t *testing.T) {
	const buyers = 8
	// Buyers don't overlap every time, so one round could pass by luck.
	const rounds = 20
	pool := raceDB(t)
	ctx := t.Context()

	var offerID int64
	err := pool.QueryRow(ctx, `
		WITH s AS (INSERT INTO sellers (name, rating) VALUES ('Seller', 4) RETURNING id),
		p AS (INSERT INTO products (slug, name, image_url, platform, region, type)
		      VALUES ('race', 'Race', 'https://img.test/a.jpg', 'steam', 'global', 'game') RETURNING id)
		INSERT INTO offers (product_id, seller_id, price_cents) SELECT p.id, s.id, 594 FROM p, s RETURNING id`).Scan(&offerID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO keys (offer_id, code) VALUES ($1, 'LAST-KEY')`, offerID); err != nil {
		t.Fatal(err)
	}

	service := NewService(pool, &fakePayments{states: map[string]PaymentState{}})
	request := Request{Items: []Item{{OfferID: offerID, Quantity: 1}}, Method: "card", TotalCents: 594}
	users := make([]auth.User, buyers)
	for i := range users {
		err := pool.QueryRow(ctx, `INSERT INTO users (email, password_hash) VALUES ($1, '!') RETURNING id`,
			fmt.Sprintf("racer%d@example.test", i)).Scan(&users[i].ID)
		if err != nil {
			t.Fatal(err)
		}
	}

	for range rounds {
		if _, err := pool.Exec(ctx, `DELETE FROM orders`); err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(ctx, `UPDATE keys SET status = 'available'`); err != nil {
			t.Fatal(err)
		}
		results := make([]error, buyers)
		ready := make(chan struct{})
		var done sync.WaitGroup
		for i, user := range users {
			done.Go(func() {
				<-ready
				_, results[i] = service.Start(ctx, user, request)
			})
		}
		close(ready)
		done.Wait()

		won := 0
		for _, err := range results {
			var rejected *RejectedError
			switch {
			case err == nil:
				won++
			case !errors.As(err, &rejected):
				t.Fatalf("a losing buyer got %v, want RejectedError", err)
			}
		}
		var orders, reserved int
		err := pool.QueryRow(ctx, `
			SELECT (SELECT count(*) FROM orders), (SELECT count(*) FROM keys WHERE status = 'reserved')`).Scan(&orders, &reserved)
		if err != nil {
			t.Fatal(err)
		}
		if won != 1 || orders != 1 || reserved != 1 {
			t.Fatalf("%d buyers won, %d orders, %d keys reserved; want 1 of each", won, orders, reserved)
		}
	}
}
