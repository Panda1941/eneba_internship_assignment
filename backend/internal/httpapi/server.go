package httpapi

import (
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/catalog"
	"github.com/Panda1941/eneba_internship_assignment/backend/internal/checkout"
)

type Server struct {
	db       *pgxpool.Pool
	checkout *checkout.Service
	// Verifies that a webhook call really comes from Stripe.
	webhookSecret string
	corsOrigins   []string
}

func NewServer(db *pgxpool.Pool, checkout *checkout.Service, webhookSecret string, corsOrigins []string) *Server {
	return &Server{db: db, checkout: checkout, webhookSecret: webhookSecret, corsOrigins: corsOrigins}
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", s.handleHealth)

	// The homepage layout, then one endpoint per block's content.
	mux.HandleFunc("GET /api/home", s.handleHome)
	mux.HandleFunc("GET /api/home/banners", s.handleBanners)
	mux.HandleFunc("GET /api/home/categories", s.handleCategories)
	mux.HandleFunc("GET /api/home/best-sellers", s.handleBestSellers)
	mux.HandleFunc("GET /api/home/deals", s.handleDeals)
	mux.HandleFunc("GET /api/home/new-releases", s.handleNewReleases)

	mux.HandleFunc("GET /api/products", s.handleStore)
	mux.HandleFunc("GET /api/search/suggestions", s.handleSuggestions)
	mux.HandleFunc("GET /api/settings", s.handleSettings)
	mux.HandleFunc("GET /api/products/{slug}", s.handleProduct)
	mux.HandleFunc("GET /api/products/{slug}/related", s.handleRelatedProducts)
	mux.HandleFunc("GET /api/offers", s.handleOffers)

	mux.HandleFunc("GET /api/wishlist", s.requireUser(s.handleWishlist))
	mux.HandleFunc("GET /api/products/{slug}/wishlist", s.handleWishlistStatus)
	mux.HandleFunc("PUT /api/products/{slug}/wishlist", s.handleWishlistChange(catalog.AddToWishlist))
	mux.HandleFunc("DELETE /api/products/{slug}/wishlist", s.handleWishlistChange(catalog.RemoveFromWishlist))

	mux.HandleFunc("POST /api/auth/register", s.handleRegister)
	mux.HandleFunc("POST /api/auth/login", s.handleLogin)
	mux.HandleFunc("POST /api/auth/logout", s.handleLogout)
	mux.HandleFunc("GET /api/auth/me", s.requireUser(s.handleMe))

	mux.HandleFunc("GET /api/checkout/methods", s.handlePaymentMethods)
	mux.HandleFunc("POST /api/checkout", s.requireUser(s.handleCheckout))
	mux.HandleFunc("GET /api/orders", s.requireUser(s.handleOrders))
	mux.HandleFunc("GET /api/orders/{id}", s.handleOrder("load order", s.checkout.Order))
	mux.HandleFunc("POST /api/orders/{id}/confirm", s.handleOrder("confirm order", s.checkout.Confirm))
	mux.HandleFunc("POST /api/orders/{id}/cancel", s.handleOrder("cancel order", s.checkout.Cancel))
	mux.HandleFunc("POST /api/stripe/webhook", s.handleStripeWebhook)
	return withCORS(s.corsOrigins, mux)
}
