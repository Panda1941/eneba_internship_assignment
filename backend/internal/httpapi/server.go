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
	return withCORS(s.corsOrigins, mux)
}
