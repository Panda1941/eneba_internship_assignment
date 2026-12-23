package checkout

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/catalog"
)

type Order struct {
	ID         int64       `json:"id"`
	Status     string      `json:"status"` // pending, paid or cancelled
	TotalCents int         `json:"totalCents"`
	CreatedAt  time.Time   `json:"createdAt"`
	PaidAt     *time.Time  `json:"paidAt"`
	ExpiresAt  time.Time   `json:"expiresAt"`
	PaymentURL *string     `json:"paymentUrl"` // only while pending
	Items      []OrderItem `json:"items"`

	sessionID *string
}

// OrderItem is one key. Two copies of a game are two items.
type OrderItem struct {
	ID         int64  `json:"id"`
	OfferID    int64  `json:"offerId"`
	PriceCents int    `json:"priceCents"`
	SellerName string `json:"sellerName"`
	// Key is the code the buyer paid for. Only in a single paid order, never in the list.
	Key     *string      `json:"key"`
	Product OrderProduct `json:"product"`
}

type OrderProduct struct {
	Slug          string             `json:"slug"`
	Name          string             `json:"name"`
	ImageURL      string             `json:"imageUrl"`
	PlatformLabel string             `json:"platformLabel"`
	Activation    catalog.Activation `json:"activation"`
}

const orderColumns = `id, status, total_cents, created_at, paid_at, expires_at, payment_url, stripe_session_id`

func scanOrder(row pgx.CollectableRow) (Order, error) {
	var o Order
	err := row.Scan(&o.ID, &o.Status, &o.TotalCents, &o.CreatedAt, &o.PaidAt, &o.ExpiresAt, &o.PaymentURL, &o.sessionID)
	return o, err
}

// Orders returns the buyer's orders, newest first. Cancelled ones are left out:
// every return from the payment page makes one, and nothing was bought.
func (s *Service) Orders(ctx context.Context, userID int64) ([]Order, error) {
	rows, err := s.db.Query(ctx, `
		SELECT `+orderColumns+` FROM orders
		WHERE user_id = $1 AND status <> 'cancelled'
		ORDER BY created_at DESC, id DESC`, userID)
	if err != nil {
		return nil, fmt.Errorf("query orders: %w", err)
	}
	orders, err := pgx.CollectRows(rows, scanOrder)
	if err != nil {
		return nil, fmt.Errorf("read orders: %w", err)
	}
	ids := make([]int64, len(orders))
	for i, order := range orders {
		ids[i] = order.ID
	}
	items, err := s.items(ctx, ids)
	if err != nil {
		return nil, err
	}
	for i := range orders {
		orders[i].Items = items[orders[i].ID]
		for j := range orders[i].Items {
			orders[i].Items[j].Key = nil
		}
	}
	return orders, nil
}

// Order returns one order of this buyer, with its keys once paid. Someone
// else's order is ErrNotFound, like one that doesn't exist.
func (s *Service) Order(ctx context.Context, userID, orderID int64) (Order, error) {
	rows, err := s.db.Query(ctx, `SELECT `+orderColumns+` FROM orders WHERE id = $1 AND user_id = $2`, orderID, userID)
	if err != nil {
		return Order{}, fmt.Errorf("query order: %w", err)
	}
	order, err := pgx.CollectExactlyOneRow(rows, scanOrder)
	if errors.Is(err, pgx.ErrNoRows) {
		return Order{}, ErrNotFound
	}
	if err != nil {
		return Order{}, fmt.Errorf("read order: %w", err)
	}
	items, err := s.items(ctx, []int64{orderID})
	if err != nil {
		return Order{}, err
	}
	order.Items = items[orderID]
	return order, nil
}

func (s *Service) items(ctx context.Context, orderIDs []int64) (map[int64][]OrderItem, error) {
	rows, err := s.db.Query(ctx, `
		SELECT i.order_id, i.id, i.offer_id, i.price_cents, s.name, k.code,
		       p.slug, p.name, p.image_url, p.platform, p.region, p.type
		FROM order_items i
		JOIN offers o ON o.id = i.offer_id
		JOIN sellers s ON s.id = o.seller_id
		JOIN products p ON p.id = o.product_id
		LEFT JOIN keys k ON k.id = i.key_id AND k.status = 'sold'
		WHERE i.order_id = ANY($1)
		ORDER BY i.id`, orderIDs)
	if err != nil {
		return nil, fmt.Errorf("query order items: %w", err)
	}
	items := map[int64][]OrderItem{}
	var orderID int64
	var item OrderItem
	var platform, region, typ string
	_, err = pgx.ForEachRow(rows, []any{
		&orderID, &item.ID, &item.OfferID, &item.PriceCents, &item.SellerName, &item.Key,
		&item.Product.Slug, &item.Product.Name, &item.Product.ImageURL, &platform, &region, &typ,
	}, func() error {
		item.Product.PlatformLabel = catalog.PlatformLabel(platform)
		item.Product.Activation = catalog.ActivationFor(platform, region, typ)
		items[orderID] = append(items[orderID], item)
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("read order items: %w", err)
	}
	return items, nil
}
