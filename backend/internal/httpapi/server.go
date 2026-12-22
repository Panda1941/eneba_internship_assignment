package httpapi

import (
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Server struct {
	db          *pgxpool.Pool
	corsOrigins []string
}

func NewServer(db *pgxpool.Pool, corsOrigins []string) *Server {
	return &Server{db: db, corsOrigins: corsOrigins}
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

	mux.HandleFunc("POST /api/auth/register", s.handleRegister)
	mux.HandleFunc("POST /api/auth/login", s.handleLogin)
	mux.HandleFunc("POST /api/auth/logout", s.handleLogout)
	mux.HandleFunc("GET /api/auth/me", s.requireUser(s.handleMe))
	return withCORS(s.corsOrigins, mux)
}
