package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/stripe/stripe-go/v87"
	"github.com/stripe/stripe-go/v87/webhook"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/auth"
	"github.com/Panda1941/eneba_internship_assignment/backend/internal/checkout"
)

const (
	// maxCheckoutBytes fits far more lines than an order may have.
	maxCheckoutBytes = 16 << 10
	maxWebhookBytes  = 1 << 20
	// checkoutTimeout covers our queries and a few calls to Stripe.
	checkoutTimeout = 30 * time.Second
)

func (s *Server) handlePaymentMethods(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"methods": checkout.Methods})
}

func (s *Server) handleCheckout(w http.ResponseWriter, r *http.Request, user auth.User) {
	var request checkout.Request
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxCheckoutBytes)).Decode(&request); err != nil {
		writeError(w, http.StatusBadRequest, "Send a JSON object with items, method and totalCents.")
		return
	}
	ctx, cancel := detached(r)
	defer cancel()
	started, err := s.checkout.Start(ctx, user, request)
	if err != nil {
		checkoutError(w, r, "start checkout", err)
		return
	}
	writeJSON(w, http.StatusCreated, started)
}

func (s *Server) handleOrders(w http.ResponseWriter, r *http.Request, user auth.User) {
	orders, err := s.checkout.Orders(r.Context(), user.ID)
	if err != nil {
		checkoutError(w, r, "load orders", err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"orders": orders})
}

type orderAction func(ctx context.Context, userID, orderID int64) (checkout.Order, error)

// handleOrder answers with the order {id} after running the action on it.
func (s *Server) handleOrder(name string, action orderAction) http.HandlerFunc {
	return s.requireUser(func(w http.ResponseWriter, r *http.Request, user auth.User) {
		id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
		if err != nil {
			checkoutError(w, r, name, checkout.ErrNotFound)
			return
		}
		ctx, cancel := detached(r)
		defer cancel()
		order, err := action(ctx, user.ID, id)
		if err != nil {
			checkoutError(w, r, name, err)
			return
		}
		// The keys in it are worth money, so no cache may keep a copy.
		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, http.StatusOK, map[string]any{"order": order})
	})
}

// handleStripeWebhook is called by Stripe, not by the frontend. The signature
// proves that. Any answer but 2xx makes Stripe send the event again later.
func (s *Server) handleStripeWebhook(w http.ResponseWriter, r *http.Request) {
	if s.webhookSecret == "" {
		writeError(w, http.StatusServiceUnavailable, "STRIPE_WEBHOOK_SECRET is not set")
		return
	}
	payload, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxWebhookBytes))
	if err != nil {
		writeError(w, http.StatusBadRequest, "could not read body")
		return
	}
	// Only the session's id is used, so the event's API version doesn't matter.
	event, err := webhook.ConstructEventWithOptions(payload, r.Header.Get("Stripe-Signature"), s.webhookSecret,
		webhook.ConstructEventOptions{IgnoreAPIVersionMismatch: true})
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid signature")
		return
	}
	switch event.Type {
	case stripe.EventTypeCheckoutSessionCompleted, stripe.EventTypeCheckoutSessionExpired:
		var session struct {
			ID string `json:"id"`
		}
		if err := json.Unmarshal(event.Data.Raw, &session); err != nil {
			writeError(w, http.StatusBadRequest, "could not read session")
			return
		}
		ctx, cancel := detached(r)
		defer cancel()
		if err := s.checkout.SessionChanged(ctx, session.ID); err != nil {
			slog.Error("handle Stripe event", "event", event.ID, "error", err)
			writeError(w, http.StatusInternalServerError, "could not handle event")
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

// detached lets work that spans our database and Stripe finish even if the
// buyer closes the page halfway.
func detached(r *http.Request) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.WithoutCancel(r.Context()), checkoutTimeout)
}

func checkoutError(w http.ResponseWriter, r *http.Request, action string, err error) {
	var rejected *checkout.RejectedError
	switch {
	case errors.As(err, &rejected):
		writeError(w, http.StatusConflict, rejected.Message)
	case errors.Is(err, checkout.ErrNotFound):
		writeError(w, http.StatusNotFound, "Order not found.")
	case errors.Is(err, checkout.ErrUnavailable):
		writeError(w, http.StatusServiceUnavailable, "Payments aren't set up on this server.")
	default:
		serverError(w, r, action, err)
	}
}
