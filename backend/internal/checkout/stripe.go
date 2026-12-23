package checkout

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"unicode"

	"github.com/stripe/stripe-go/v87"
)

// Stripe takes payments on Stripe's hosted Checkout page.
type Stripe struct {
	client *stripe.Client
	// Where the buyer returns to, without a trailing slash.
	frontendURL string
}

func NewStripe(secretKey, frontendURL string) *Stripe {
	return &Stripe{client: stripe.NewClient(secretKey), frontendURL: strings.TrimRight(frontendURL, "/")}
}

func (s *Stripe) Create(ctx context.Context, request PaymentRequest) (Payment, error) {
	orderID := strconv.FormatInt(request.OrderID, 10)
	params := &stripe.CheckoutSessionCreateParams{
		Mode:                      stripe.String(stripe.CheckoutSessionModePayment),
		AllowedPaymentMethodTypes: []*string{stripe.String(request.Method)},
		SuccessURL:                stripe.String(s.frontendURL + "/checkout/success?order=" + orderID),
		CancelURL:                 stripe.String(s.frontendURL + "/checkout?cancelled=" + orderID),
		ExpiresAt:                 stripe.Int64(request.ExpiresAt.Unix()),
		ClientReferenceID:         stripe.String(orderID),
		// Without this Stripe may charge in the buyer's own currency.
		AdaptivePricing: &stripe.CheckoutSessionCreateAdaptivePricingParams{Enabled: stripe.Bool(false)},
		// The page's colors, from frontend/src/styles/_colors.scss.
		BrandingSettings: &stripe.CheckoutSessionCreateBrandingSettingsParams{
			DisplayName:     stripe.String("Student demo key shop"),
			BackgroundColor: stripe.String("#351183"),
			ButtonColor:     stripe.String("#fad318"),
			BorderStyle:     stripe.String("rectangular"),
			FontFamily:      stripe.String("montserrat"),
		},
	}
	// Stripe refuses the whole request for an address with other letters. The
	// buyer can then type one on the payment page.
	if strings.IndexFunc(request.Email, func(r rune) bool { return r > unicode.MaxASCII }) < 0 {
		params.CustomerEmail = stripe.String(request.Email)
	}
	for _, line := range request.Lines {
		params.LineItems = append(params.LineItems, &stripe.CheckoutSessionCreateLineItemParams{
			Quantity: stripe.Int64(int64(line.Quantity)),
			PriceData: &stripe.CheckoutSessionCreateLineItemPriceDataParams{
				Currency:   stripe.String(stripe.CurrencyEUR),
				UnitAmount: stripe.Int64(int64(line.PriceCents)),
				ProductData: &stripe.CheckoutSessionCreateLineItemPriceDataProductDataParams{
					Name:        stripe.String(line.Name),
					Description: stripe.String("Sold by " + line.Seller),
					Images:      []*string{stripe.String(line.ImageURL)},
				},
			},
		})
	}
	session, err := s.client.V1CheckoutSessions.Create(ctx, params)
	if err != nil {
		return Payment{}, err
	}
	return toPayment(session), nil
}

func (s *Stripe) Get(ctx context.Context, sessionID string) (Payment, error) {
	session, err := s.client.V1CheckoutSessions.Retrieve(ctx, sessionID, nil)
	var stripeErr *stripe.Error
	if errors.As(err, &stripeErr) && stripeErr.Code == stripe.ErrorCodeResourceMissing {
		// The order was made with another Stripe account's key. Nobody can pay it
		// into this account, and it must not block its buyer forever.
		return Payment{SessionID: sessionID, State: PaymentExpired}, nil
	}
	if err != nil {
		return Payment{}, err
	}
	return toPayment(session), nil
}

func (s *Stripe) Expire(ctx context.Context, sessionID string) error {
	_, err := s.client.V1CheckoutSessions.Expire(ctx, sessionID, nil)
	return err
}

func (s *Stripe) Refund(ctx context.Context, payment Payment) error {
	if payment.IntentID == "" {
		return fmt.Errorf("session %s has no payment to refund", payment.SessionID)
	}
	_, err := s.client.V1Refunds.Create(ctx, &stripe.RefundCreateParams{PaymentIntent: stripe.String(payment.IntentID)})
	var stripeErr *stripe.Error
	if errors.As(err, &stripeErr) && stripeErr.Code == stripe.ErrorCodeChargeAlreadyRefunded {
		return nil
	}
	return err
}

func toPayment(session *stripe.CheckoutSession) Payment {
	payment := Payment{SessionID: session.ID, URL: session.URL}
	switch {
	case session.PaymentStatus == stripe.CheckoutSessionPaymentStatusPaid:
		payment.State = PaymentPaid
	case session.Status == stripe.CheckoutSessionStatusExpired:
		payment.State = PaymentExpired
	}
	if session.PaymentIntent != nil {
		payment.IntentID = session.PaymentIntent.ID
	}
	return payment
}
