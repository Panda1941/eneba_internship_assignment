// Package checkout turns a cart into a paid order: it reserves keys, sends the
// buyer to the payment page and hands over the keys once the payment is in.
package checkout

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/auth"
)

const (
	// reservationTime is how long the buyer has to pay. Stripe's minimum is 30
	// minutes from the moment it gets the request, so this leaves a little room.
	reservationTime = 31 * time.Minute
	// sweepGrace lets a payment that started just before the deadline finish.
	sweepGrace = 5 * time.Minute

	cleanupTimeout = 5 * time.Second

	maxKeysPerOrder = 50
	// minTotalCents is the smallest card payment Stripe accepts in euros.
	minTotalCents = 50
)

var (
	ErrNotFound = errors.New("order not found")
	// ErrUnavailable means the server has no Stripe key.
	ErrUnavailable = errors.New("payments are not configured")
)

// RejectedError says why this cart can't be checked out. Message is shown to the buyer.
type RejectedError struct{ Message string }

func (e *RejectedError) Error() string { return e.Message }

// DB is a pool or, in tests, a transaction.
type DB interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
	Begin(ctx context.Context) (pgx.Tx, error)
}

// Payments is the payment provider. Stripe implements it; tests use a fake.
type Payments interface {
	Create(ctx context.Context, request PaymentRequest) (Payment, error)
	Get(ctx context.Context, sessionID string) (Payment, error)
	// Expire makes an open payment page unpayable. It fails if it was already paid or expired.
	Expire(ctx context.Context, sessionID string) error
	Refund(ctx context.Context, payment Payment) error
}

type PaymentState int

const (
	PaymentOpen PaymentState = iota
	PaymentPaid
	PaymentExpired
)

// Payment is one visit to the payment page.
type Payment struct {
	SessionID string
	URL       string
	State     PaymentState
	// IntentID identifies the charge, for refunds. Empty until paid.
	IntentID string
}

type PaymentRequest struct {
	OrderID   int64
	Email     string
	Method    string
	ExpiresAt time.Time
	Lines     []PaymentLine
}

type PaymentLine struct {
	Name       string
	Seller     string
	ImageURL   string
	PriceCents int
	Quantity   int
}

type Service struct {
	db DB
	// nil when the server has no Stripe key.
	payments Payments
}

func NewService(db DB, payments Payments) *Service {
	return &Service{db: db, payments: payments}
}

type Item struct {
	OfferID  int64 `json:"offerId"`
	Quantity int   `json:"quantity"`
}

type Request struct {
	Items  []Item `json:"items"`
	Method string `json:"method"`
	// TotalCents is what the buyer was shown. If prices changed since, checkout
	// stops instead of charging a different amount.
	TotalCents int `json:"totalCents"`
}

// Started is a pending order and the page where the buyer pays for it.
type Started struct {
	OrderID    int64  `json:"orderId"`
	PaymentURL string `json:"paymentUrl"`
}

// Start reserves the keys in a pending order and opens a payment page for it.
func (s *Service) Start(ctx context.Context, user auth.User, request Request) (Started, error) {
	if s.payments == nil {
		return Started{}, ErrUnavailable
	}
	if err := validate(request); err != nil {
		return Started{}, err
	}
	// A buyer who came back and starts over gets the keys of the first try back.
	paid, err := s.cancelWhere(ctx, `user_id = $1`, user.ID)
	if err != nil {
		return Started{}, err
	}
	if paid {
		// They paid but never saw the keys, and the cart may hold the same games.
		return Started{}, &RejectedError{Message: "Your last payment went through. Its keys are in your orders, so check there before buying again."}
	}

	expiresAt := time.Now().Add(reservationTime)
	orderID, lines, err := s.reserve(ctx, user.ID, request, expiresAt)
	if err != nil {
		return Started{}, err
	}

	payment, err := s.payments.Create(ctx, PaymentRequest{
		OrderID: orderID, Email: user.Email, Method: request.Method, ExpiresAt: expiresAt, Lines: lines,
	})
	if err != nil {
		// A fresh deadline: the usual reason to get here is that ctx ran out.
		cleanup, cancel := context.WithTimeout(context.WithoutCancel(ctx), cleanupTimeout)
		defer cancel()
		return Started{}, errors.Join(fmt.Errorf("create payment: %w", err), s.release(cleanup, orderID, nil))
	}
	saved, err := s.db.Exec(ctx, `
		UPDATE orders SET stripe_session_id = $2, payment_url = $3
		WHERE id = $1 AND status = 'pending'`, orderID, payment.SessionID, payment.URL)
	if err != nil {
		// Nobody has the page's URL yet, so it can't be paid; the sweeper cancels the order.
		return Started{}, fmt.Errorf("save payment: %w", err)
	}
	if saved.RowsAffected() == 0 {
		// A second checkout by the same buyer cancelled this one while Stripe answered.
		if err := s.payments.Expire(ctx, payment.SessionID); err != nil {
			slog.Error("expire replaced payment", "order", orderID, "error", err)
		}
		return Started{}, &RejectedError{Message: "You started another checkout. Continue there, or try again."}
	}
	return Started{OrderID: orderID, PaymentURL: payment.URL}, nil
}

func validate(request Request) error {
	if !slices.ContainsFunc(Methods, func(m Method) bool { return m.ID == request.Method }) {
		return &RejectedError{Message: "Choose a payment method."}
	}
	if len(request.Items) == 0 {
		return &RejectedError{Message: "Your cart is empty."}
	}
	seen := map[int64]bool{}
	count := 0
	for _, item := range request.Items {
		if item.Quantity < 1 || seen[item.OfferID] {
			return &RejectedError{Message: "Something in your cart isn't right. Reload the page and try again."}
		}
		seen[item.OfferID] = true
		// Checked inside the loop, so huge quantities can't overflow the sum.
		if item.Quantity > maxKeysPerOrder {
			count = item.Quantity
			break
		}
		count += item.Quantity
	}
	if count > maxKeysPerOrder {
		return &RejectedError{Message: fmt.Sprintf("One order can have at most %d keys. Lower the quantity.", maxKeysPerOrder)}
	}
	return nil
}

// reserve creates the pending order. Either every key is reserved or nothing changes.
func (s *Service) reserve(ctx context.Context, userID int64, request Request, expiresAt time.Time) (int64, []PaymentLine, error) {
	var orderID int64
	lines := make([]PaymentLine, 0, len(request.Items))
	err := pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		total := 0
		for _, item := range request.Items {
			line := PaymentLine{Quantity: item.Quantity}
			err := tx.QueryRow(ctx, `
				SELECT p.name, s.name, p.image_url, o.price_cents
				FROM offers o
				JOIN products p ON p.id = o.product_id
				JOIN sellers s ON s.id = o.seller_id
				WHERE o.id = $1`, item.OfferID).Scan(&line.Name, &line.Seller, &line.ImageURL, &line.PriceCents)
			if errors.Is(err, pgx.ErrNoRows) {
				return &RejectedError{Message: "An offer in your cart is no longer sold. Remove it to continue."}
			}
			if err != nil {
				return fmt.Errorf("load offer: %w", err)
			}
			total += line.PriceCents * line.Quantity
			lines = append(lines, line)
		}
		if total != request.TotalCents {
			return &RejectedError{Message: "A price changed while you were shopping. Check the new total and try again."}
		}
		if total < minTotalCents {
			return &RejectedError{Message: "Orders under €0.50 can't be paid online. Add something else."}
		}

		err := tx.QueryRow(ctx, `
			INSERT INTO orders (user_id, total_cents, expires_at) VALUES ($1, $2, $3)
			ON CONFLICT (user_id) WHERE status = 'pending' DO NOTHING
			RETURNING id`, userID, total, expiresAt).Scan(&orderID)
		if errors.Is(err, pgx.ErrNoRows) {
			return &RejectedError{Message: "You're already checking out in another tab. Try again in a moment."}
		}
		if err != nil {
			return fmt.Errorf("insert order: %w", err)
		}

		for i, item := range request.Items {
			// SKIP LOCKED passes over keys another buyer is reserving right now, so
			// two buyers never wait for or get the same key.
			reserved, err := tx.Exec(ctx, `
				WITH picked AS MATERIALIZED (
					SELECT id FROM keys
					WHERE offer_id = $2 AND status = 'available'
					ORDER BY id LIMIT $3
					FOR UPDATE SKIP LOCKED
				), reserved AS (
					UPDATE keys k SET status = 'reserved' FROM picked WHERE k.id = picked.id RETURNING k.id
				)
				INSERT INTO order_items (order_id, offer_id, price_cents, key_id)
				SELECT $1, $2, $4, id FROM reserved`, orderID, item.OfferID, item.Quantity, lines[i].PriceCents)
			if err != nil {
				return fmt.Errorf("reserve keys: %w", err)
			}
			// No number in the message: a buyer whose own checkout is about to fail
			// can hold some of the keys right now, so it could be too low.
			if reserved.RowsAffected() < int64(item.Quantity) {
				return &RejectedError{Message: fmt.Sprintf("Someone just bought %s from %s, and there aren't enough keys left. Check your cart and try again.", lines[i].Name, lines[i].Seller)}
			}
		}
		return nil
	})
	return orderID, lines, err
}

// Confirm asks the payment provider about a pending order and completes it if
// the buyer paid. The buyer's browser calls this after paying, so the keys show
// up even if the webhook is late or was never set up.
func (s *Service) Confirm(ctx context.Context, userID, orderID int64) (Order, error) {
	order, err := s.Order(ctx, userID, orderID)
	if err != nil || order.Status != "pending" || order.sessionID == nil || s.payments == nil {
		return order, err
	}
	if err := s.settle(ctx, order.ID, *order.sessionID); err != nil {
		return Order{}, err
	}
	return s.Order(ctx, userID, orderID)
}

// Cancel gives up a pending order and puts its keys back on sale. If the buyer
// paid in the meantime the order is completed instead, so check its status.
func (s *Service) Cancel(ctx context.Context, userID, orderID int64) (Order, error) {
	order, err := s.Order(ctx, userID, orderID)
	if err != nil || order.Status != "pending" {
		return order, err
	}
	if _, err := s.cancel(ctx, order.ID, order.sessionID); err != nil {
		return Order{}, err
	}
	return s.Order(ctx, userID, orderID)
}

// SessionChanged handles the payment provider's news about a payment page.
// Sessions of other databases that share the Stripe account are ignored.
func (s *Service) SessionChanged(ctx context.Context, sessionID string) error {
	var orderID int64
	err := s.db.QueryRow(ctx, `SELECT id FROM orders WHERE stripe_session_id = $1`, sessionID).Scan(&orderID)
	if errors.Is(err, pgx.ErrNoRows) {
		slog.Warn("webhook for an unknown payment session", "session", sessionID)
		return nil
	}
	if err != nil {
		return fmt.Errorf("find order of session: %w", err)
	}
	return s.settle(ctx, orderID, sessionID)
}

// Sweep cancels pending orders whose time is up. It asks the payment provider
// first, so an order that was paid without us noticing is completed.
func (s *Service) Sweep(ctx context.Context) error {
	if s.payments == nil {
		return nil
	}
	_, err := s.cancelWhere(ctx, `expires_at < $1`, time.Now().Add(-sweepGrace))
	return err
}

// cancelWhere cancels the matching pending orders. paid says that at least one
// turned out to be paid and was completed instead.
func (s *Service) cancelWhere(ctx context.Context, condition string, arg any) (paid bool, err error) {
	type pendingOrder struct {
		ID        int64
		SessionID *string
	}
	rows, err := s.db.Query(ctx,
		`SELECT id, stripe_session_id FROM orders WHERE status = 'pending' AND `+condition, arg)
	if err != nil {
		return false, fmt.Errorf("query pending orders: %w", err)
	}
	pending, err := pgx.CollectRows(rows, pgx.RowToStructByPos[pendingOrder])
	if err != nil {
		return false, fmt.Errorf("read pending orders: %w", err)
	}
	var failures []error
	for _, order := range pending {
		orderPaid, err := s.cancel(ctx, order.ID, order.SessionID)
		if err != nil {
			failures = append(failures, fmt.Errorf("cancel order %d: %w", order.ID, err))
		}
		paid = paid || orderPaid
	}
	return paid, errors.Join(failures...)
}

// cancel closes the payment page before releasing the keys. In the other order
// a buyer could pay for keys that were just sold to someone else. paid says
// that the buyer had already paid, so the order was completed instead.
func (s *Service) cancel(ctx context.Context, orderID int64, sessionID *string) (paid bool, err error) {
	if sessionID == nil {
		if err := s.release(ctx, orderID, nil); err != nil {
			return false, err
		}
		// Start may have saved a payment page since sessionID was read. Then the
		// order is still pending, and that page has to be closed first.
		err := s.db.QueryRow(ctx, `
			SELECT stripe_session_id FROM orders WHERE id = $1 AND status = 'pending'`, orderID).Scan(&sessionID)
		if errors.Is(err, pgx.ErrNoRows) {
			return false, nil
		}
		if err != nil {
			return false, fmt.Errorf("reload order: %w", err)
		}
	}
	if s.payments == nil {
		return false, ErrUnavailable
	}
	expireErr := s.payments.Expire(ctx, *sessionID)
	if expireErr == nil {
		return false, s.release(ctx, orderID, sessionID)
	}
	payment, err := s.payments.Get(ctx, *sessionID)
	if err != nil {
		return false, fmt.Errorf("get payment: %w", err)
	}
	switch payment.State {
	case PaymentPaid:
		return true, s.complete(ctx, orderID, payment)
	case PaymentExpired:
		return false, s.release(ctx, orderID, sessionID)
	default:
		return false, fmt.Errorf("expire payment: %w", expireErr)
	}
}

func (s *Service) settle(ctx context.Context, orderID int64, sessionID string) error {
	if s.payments == nil {
		return ErrUnavailable
	}
	payment, err := s.payments.Get(ctx, sessionID)
	if err != nil {
		return fmt.Errorf("get payment: %w", err)
	}
	switch payment.State {
	case PaymentPaid:
		return s.complete(ctx, orderID, payment)
	case PaymentExpired:
		return s.release(ctx, orderID, &sessionID)
	default:
		return nil
	}
}

// complete marks a pending order paid and its keys sold. The webhook, the
// buyer's browser and the sweeper can all call it at once: only the first
// changes anything.
func (s *Service) complete(ctx context.Context, orderID int64, payment Payment) error {
	var status string
	err := pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, `SELECT status FROM orders WHERE id = $1 FOR UPDATE`, orderID).Scan(&status); err != nil {
			return fmt.Errorf("lock order: %w", err)
		}
		if status != "pending" {
			return nil
		}
		if _, err := tx.Exec(ctx, `
			UPDATE orders SET status = 'paid', paid_at = now(), payment_url = NULL WHERE id = $1`, orderID); err != nil {
			return fmt.Errorf("mark order paid: %w", err)
		}
		if _, err := tx.Exec(ctx, `
			UPDATE keys SET status = 'sold'
			WHERE id IN (SELECT key_id FROM order_items WHERE order_id = $1)`, orderID); err != nil {
			return fmt.Errorf("mark keys sold: %w", err)
		}
		return nil
	})
	if err != nil {
		return err
	}
	if status == "cancelled" {
		// cancel() closes the page first, so this needs something like an order
		// cancelled by hand. The keys are gone, so the money goes back.
		slog.Error("refunding a payment for a cancelled order", "order", orderID)
		if err := s.payments.Refund(ctx, payment); err != nil {
			return fmt.Errorf("refund cancelled order: %w", err)
		}
	}
	return nil
}

// release cancels a pending order and puts its keys back on sale. sessionID is
// the payment page the caller knows to be closed, or nil if there was none. If
// the order has a different one by now, nothing happens.
func (s *Service) release(ctx context.Context, orderID int64, sessionID *string) error {
	return pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		cancelled, err := tx.Exec(ctx, `
			UPDATE orders SET status = 'cancelled', payment_url = NULL
			WHERE id = $1 AND status = 'pending' AND stripe_session_id IS NOT DISTINCT FROM $2`, orderID, sessionID)
		if err != nil {
			return fmt.Errorf("cancel order: %w", err)
		}
		if cancelled.RowsAffected() == 0 {
			return nil
		}
		if _, err := tx.Exec(ctx, `
			UPDATE keys SET status = 'available'
			WHERE id IN (SELECT key_id FROM order_items WHERE order_id = $1)`, orderID); err != nil {
			return fmt.Errorf("release keys: %w", err)
		}
		// key_id is unique, so keeping it would block the key's next sale.
		if _, err := tx.Exec(ctx, `UPDATE order_items SET key_id = NULL WHERE order_id = $1`, orderID); err != nil {
			return fmt.Errorf("unlink keys: %w", err)
		}
		return nil
	})
}
