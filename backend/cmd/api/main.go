package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/checkout"
	"github.com/Panda1941/eneba_internship_assignment/backend/internal/config"
	"github.com/Panda1941/eneba_internship_assignment/backend/internal/database"
	"github.com/Panda1941/eneba_internship_assignment/backend/internal/httpapi"
)

// sweepInterval is how often unpaid orders are checked for being too old.
const sweepInterval = time.Minute

func main() {
	if err := run(); err != nil {
		slog.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	cfg := config.Load()

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	if err := database.Migrate(pool); err != nil {
		return err
	}

	payments, err := newPayments(cfg)
	if err != nil {
		return err
	}
	checkoutService := checkout.NewService(pool, payments)
	go sweepOrders(ctx, checkoutService)

	server := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           httpapi.NewServer(pool, checkoutService, cfg.StripeWebhookSecret, cfg.CORSOrigins).Handler(),
		ReadHeaderTimeout: 5 * time.Second,
	}

	serverErr := make(chan error, 1)
	go func() {
		slog.Info("listening", "addr", server.Addr)
		serverErr <- server.ListenAndServe()
	}()

	select {
	case err := <-serverErr:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
	case <-ctx.Done():
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	return server.Shutdown(shutdownCtx)
}

// newPayments returns nil, which switches checkout off, when there is no Stripe key.
func newPayments(cfg config.Config) (checkout.Payments, error) {
	if cfg.StripeSecretKey == "" {
		slog.Warn("STRIPE_SECRET_KEY is not set, so checkout is off")
		return nil, nil
	}
	// This shop sells made-up keys, so it must never take real money.
	if !strings.Contains(cfg.StripeSecretKey, "_test_") {
		return nil, errors.New("STRIPE_SECRET_KEY must be a test key (sk_test_…)")
	}
	if cfg.StripeWebhookSecret == "" {
		slog.Warn("STRIPE_WEBHOOK_SECRET is not set, so orders complete when the buyer returns or their time runs out")
	}
	return checkout.NewStripe(cfg.StripeSecretKey, cfg.FrontendURL), nil
}

func sweepOrders(ctx context.Context, service *checkout.Service) {
	ticker := time.NewTicker(sweepInterval)
	defer ticker.Stop()
	for {
		if err := service.Sweep(ctx); err != nil && ctx.Err() == nil {
			slog.Error("sweep unpaid orders", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
