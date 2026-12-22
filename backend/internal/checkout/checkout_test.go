package checkout

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/auth"
	"github.com/Panda1941/eneba_internship_assignment/backend/internal/config"
)

// fakePayments stands in for Stripe and follows its rule that only an open
// session can expire.
type fakePayments struct {
	states   map[string]PaymentState
	failNext bool
	refunded []string
}

func (f *fakePayments) Create(_ context.Context, r PaymentRequest) (Payment, error) {
	if f.failNext {
		f.failNext = false
		return Payment{}, errors.New("stripe is down")
	}
	id := fmt.Sprintf("test_session_%d", r.OrderID)
	f.states[id] = PaymentOpen
	return f.Get(context.Background(), id)
}

func (f *fakePayments) Get(_ context.Context, id string) (Payment, error) {
	return Payment{SessionID: id, URL: "https://pay.test/" + id, State: f.states[id], IntentID: "pi_" + id}, nil
}

func (f *fakePayments) Expire(_ context.Context, id string) error {
	if f.states[id] != PaymentOpen {
		return errors.New("only open sessions can be expired")
	}
	f.states[id] = PaymentExpired
	return nil
}

func (f *fakePayments) Refund(_ context.Context, p Payment) error {
	f.refunded = append(f.refunded, p.SessionID)
	return nil
}

type fixture struct {
	*testing.T
	tx       pgx.Tx
	service  *Service
	payments *fakePayments
	buyer    auth.User
	other    auth.User
	offerID  int64 // €5.94, three keys
}

// setup runs in a transaction that is rolled back, so nothing is stored.
func setup(t *testing.T) *fixture {
	ctx := t.Context()
	databaseURL := config.Load().DatabaseURL
	// The test holds table locks, so it never runs against a shared database.
	u, err := url.Parse(databaseURL)
	if err != nil || (u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1" && u.Hostname() != "::1") {
		t.Skip("skipping: DATABASE_URL is not a local database")
	}
	conn, err := pgx.Connect(ctx, databaseURL)
	if err != nil {
		t.Skipf("skipping: database not reachable (run docker compose up -d --wait): %v", err)
	}
	t.Cleanup(func() { _ = conn.Close(context.Background()) })
	tx, err := conn.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = tx.Rollback(context.Background()) })
	// Same order as the TRUNCATE in the catalog tests, so one waits for the other.
	f := &fixture{T: t, tx: tx, payments: &fakePayments{states: map[string]PaymentState{}}}
	f.exec(`LOCK TABLE order_items, orders, users, keys, offers, products, sellers IN ROW EXCLUSIVE MODE`)
	f.exec(`UPDATE orders SET status = 'cancelled' WHERE status = 'pending'`)

	f.buyer = auth.User{ID: f.id(`INSERT INTO users (email, password_hash) VALUES ('checkout.a@example.test', '!') RETURNING id`)}
	f.other = auth.User{ID: f.id(`INSERT INTO users (email, password_hash) VALUES ('checkout.b@example.test', '!') RETURNING id`)}
	f.offerID = f.id(`
		WITH s AS (INSERT INTO sellers (name, rating) VALUES ('Checkout test seller', 4) RETURNING id),
		p AS (INSERT INTO products (slug, name, image_url, platform, region, type)
		      VALUES ('checkout-test', 'Checkout Test', 'https://img.test/a.jpg', 'steam', 'global', 'game') RETURNING id)
		INSERT INTO offers (product_id, seller_id, price_cents) SELECT p.id, s.id, 594 FROM p, s RETURNING id`)
	f.exec(`INSERT INTO keys (offer_id, code) SELECT $1, 'CHECKOUT-TEST-' || n FROM generate_series(1, 3) n`, f.offerID)
	f.service = NewService(tx, f.payments)
	return f
}

func (f *fixture) exec(sql string, args ...any) {
	f.Helper()
	if _, err := f.tx.Exec(f.Context(), sql, args...); err != nil {
		f.Fatal(err)
	}
}

func (f *fixture) id(sql string, args ...any) int64 {
	f.Helper()
	var id int64
	if err := f.tx.QueryRow(f.Context(), sql, args...).Scan(&id); err != nil {
		f.Fatal(err)
	}
	return id
}

func (f *fixture) cart(quantity int) Request {
	return Request{Items: []Item{{OfferID: f.offerID, Quantity: quantity}}, Method: "card", TotalCents: 594 * quantity}
}

func (f *fixture) start(user auth.User, quantity int) (int64, string) {
	f.Helper()
	started, err := f.service.Start(f.Context(), user, f.cart(quantity))
	if err != nil {
		f.Fatalf("Start: %v", err)
	}
	return started.OrderID, fmt.Sprintf("test_session_%d", started.OrderID)
}

func (f *fixture) wantKeys(available, reserved, sold int) {
	f.Helper()
	var a, r, s int
	err := f.tx.QueryRow(f.Context(), `
		SELECT count(*) FILTER (WHERE status = 'available'), count(*) FILTER (WHERE status = 'reserved'),
		       count(*) FILTER (WHERE status = 'sold')
		FROM keys WHERE offer_id = $1`, f.offerID).Scan(&a, &r, &s)
	if err != nil {
		f.Fatal(err)
	}
	if a != available || r != reserved || s != sold {
		f.Errorf("keys = %d available, %d reserved, %d sold; want %d, %d, %d", a, r, s, available, reserved, sold)
	}
}

func TestPaidOrderDeliversKeys(t *testing.T) {
	f := setup(t)
	id, session := f.start(f.buyer, 2)
	f.wantKeys(1, 2, 0)

	order, err := f.service.Confirm(t.Context(), f.buyer.ID, id)
	if err != nil || order.Status != "pending" || order.Items[0].Key != nil {
		t.Fatalf("before paying: %+v, %v; want a pending order without keys", order, err)
	}

	f.payments.states[session] = PaymentPaid
	// The webhook and the buyer's browser both report the payment.
	if err := f.service.SessionChanged(t.Context(), session); err != nil {
		t.Fatal(err)
	}
	order, err = f.service.Confirm(t.Context(), f.buyer.ID, id)
	if err != nil {
		t.Fatal(err)
	}
	if order.Status != "paid" || order.TotalCents != 1188 || len(order.Items) != 2 {
		t.Fatalf("order = %+v, want paid with 2 items", order)
	}
	if a, b := order.Items[0].Key, order.Items[1].Key; a == nil || b == nil || *a == *b {
		t.Errorf("keys = %v, %v; want two different ones", a, b)
	}
	f.wantKeys(1, 0, 2)

	if _, err := f.service.Order(t.Context(), f.other.ID, id); !errors.Is(err, ErrNotFound) {
		t.Errorf("another user's order: %v, want ErrNotFound", err)
	}
	if order, err := f.service.Cancel(t.Context(), f.buyer.ID, id); err != nil || order.Status != "paid" {
		t.Errorf("cancelling a paid order: %s, %v; want it still paid", order.Status, err)
	}
	orders, err := f.service.Orders(t.Context(), f.buyer.ID)
	if err != nil || len(orders) != 1 || orders[0].Items[0].Key != nil {
		t.Errorf("Orders = %+v, %v; want one order without its keys", orders, err)
	}
}

func TestCancelAndRestartReleaseKeys(t *testing.T) {
	f := setup(t)
	id, _ := f.start(f.buyer, 3)
	f.wantKeys(0, 3, 0)

	var rejected *RejectedError
	if _, err := f.service.Start(t.Context(), f.other, f.cart(1)); !errors.As(err, &rejected) {
		t.Errorf("buying reserved keys: %v, want RejectedError", err)
	}
	// The first try's keys are released before the second one reserves.
	second, session := f.start(f.buyer, 3)
	if order, _ := f.service.Order(t.Context(), f.buyer.ID, id); order.Status != "cancelled" {
		t.Errorf("replaced order is %s, want cancelled", order.Status)
	}
	if order, err := f.service.Cancel(t.Context(), f.buyer.ID, second); err != nil || order.Status != "cancelled" {
		t.Errorf("Cancel: %s, %v", order.Status, err)
	}
	f.wantKeys(3, 0, 0)
	if f.payments.states[session] != PaymentExpired {
		t.Error("the payment page of a cancelled order can still be paid")
	}
}

func TestPaidJustBeforeCancelling(t *testing.T) {
	f := setup(t)
	id, session := f.start(f.buyer, 1)
	f.payments.states[session] = PaymentPaid
	if order, err := f.service.Cancel(t.Context(), f.buyer.ID, id); err != nil || order.Status != "paid" || order.Items[0].Key == nil {
		t.Errorf("Cancel after paying: %+v, %v; want the order paid with its key", order, err)
	}
}

func TestStartingAgainAfterPaying(t *testing.T) {
	f := setup(t)
	id, session := f.start(f.buyer, 1)
	f.payments.states[session] = PaymentPaid
	var rejected *RejectedError
	if _, err := f.service.Start(t.Context(), f.buyer, f.cart(1)); !errors.As(err, &rejected) {
		t.Errorf("Start after paying: %v, want RejectedError instead of a second payment", err)
	}
	if order, _ := f.service.Order(t.Context(), f.buyer.ID, id); order.Status != "paid" {
		t.Errorf("order is %s, want paid", order.Status)
	}
	f.wantKeys(2, 0, 1)
}

// Another request read the order before its payment page was saved.
func TestCancelWithOutdatedSession(t *testing.T) {
	f := setup(t)
	id, session := f.start(f.buyer, 1)
	if _, err := f.service.cancel(t.Context(), id, nil); err != nil {
		t.Fatal(err)
	}
	f.wantKeys(3, 0, 0)
	if f.payments.states[session] != PaymentExpired {
		t.Error("the keys are back on sale but the payment page can still be paid")
	}
}

func TestSweep(t *testing.T) {
	f := setup(t)
	unpaid, _ := f.start(f.buyer, 1)
	paid, session := f.start(f.other, 1)
	f.payments.states[session] = PaymentPaid
	if err := f.service.Sweep(t.Context()); err != nil {
		t.Fatal(err)
	}
	f.wantKeys(1, 2, 0)

	f.exec(`UPDATE orders SET expires_at = $1 WHERE status = 'pending'`, time.Now().Add(-sweepGrace-time.Second))
	if err := f.service.Sweep(t.Context()); err != nil {
		t.Fatal(err)
	}
	f.wantKeys(2, 0, 1)
	if order, _ := f.service.Order(t.Context(), f.buyer.ID, unpaid); order.Status != "cancelled" {
		t.Errorf("unpaid order is %s, want cancelled", order.Status)
	}
	if order, _ := f.service.Order(t.Context(), f.other.ID, paid); order.Status != "paid" {
		t.Errorf("paid order without a webhook is %s, want paid", order.Status)
	}
}

func TestPaymentForCancelledOrderIsRefunded(t *testing.T) {
	f := setup(t)
	id, session := f.start(f.buyer, 1)
	f.exec(`UPDATE orders SET status = 'cancelled' WHERE id = $1`, id)
	f.payments.states[session] = PaymentPaid
	if err := f.service.SessionChanged(t.Context(), session); err != nil {
		t.Fatal(err)
	}
	if len(f.payments.refunded) != 1 {
		t.Errorf("refunds = %v, want one", f.payments.refunded)
	}
}

func TestRejectedCheckoutChangesNothing(t *testing.T) {
	f := setup(t)
	line := Item{OfferID: f.offerID, Quantity: 1}
	for name, request := range map[string]Request{
		"empty":            {Method: "card"},
		"unknown method":   {Method: "cash", Items: []Item{line}, TotalCents: 594},
		"negative":         {Method: "card", Items: []Item{{OfferID: f.offerID, Quantity: -1}}, TotalCents: -594},
		"same offer twice": {Method: "card", Items: []Item{line, line}, TotalCents: 1188},
		"too many":         f.cart(maxKeysPerOrder + 1),
		"more than stock":  f.cart(4),
		"changed price":    {Method: "card", Items: []Item{line}, TotalCents: 500},
		"unknown offer":    {Method: "card", Items: []Item{{OfferID: 1 << 40, Quantity: 1}}},
	} {
		var rejected *RejectedError
		if _, err := f.service.Start(t.Context(), f.buyer, request); !errors.As(err, &rejected) {
			t.Errorf("%s: %v, want RejectedError", name, err)
		}
	}
	f.payments.failNext = true
	if _, err := f.service.Start(t.Context(), f.buyer, f.cart(1)); err == nil {
		t.Error("Start succeeded although the payment provider failed")
	}
	f.wantKeys(3, 0, 0)
}
