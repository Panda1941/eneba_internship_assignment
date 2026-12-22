package config

import (
	"errors"
	"io/fs"
	"log/slog"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

const localDatabaseURL = "postgres://eneba:eneba@127.0.0.1:5433/eneba?sslmode=disable"

type Config struct {
	Port        string
	DatabaseURL string
	CORSOrigins []string
	// Where the frontend runs. Stripe sends the buyer back there.
	FrontendURL string
	// Empty means checkout is switched off.
	StripeSecretKey     string
	StripeWebhookSecret string
}

// Load reads the environment, and for local development a .env file in the
// working directory. A variable that is really set wins over the file.
func Load() Config {
	if err := godotenv.Load(); err != nil && !errors.Is(err, fs.ErrNotExist) {
		slog.Error("read .env", "error", err)
	}
	return Config{
		Port:        getEnv("PORT", "8080"),
		DatabaseURL: getEnv("DATABASE_URL", localDatabaseURL),
		CORSOrigins: splitList(getEnv("CORS_ORIGINS", "http://localhost:5173")),
		FrontendURL: getEnv("FRONTEND_URL", "http://localhost:5173"),

		StripeSecretKey:     getEnv("STRIPE_SECRET_KEY", ""),
		StripeWebhookSecret: getEnv("STRIPE_WEBHOOK_SECRET", ""),
	}
}

func getEnv(key, fallback string) string {
	if value, ok := os.LookupEnv(key); ok && value != "" {
		return value
	}
	return fallback
}

func splitList(value string) []string {
	var items []string
	for _, item := range strings.Split(value, ",") {
		if trimmed := strings.TrimSpace(item); trimmed != "" {
			items = append(items, trimmed)
		}
	}
	return items
}
