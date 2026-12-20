package httpapi

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/catalog"
)

// railSize is how many products each homepage product rail shows.
const railSize = 10

// homeBlock is one block of the homepage. The frontend renders blocks in this
// order and fetches each block's content from its Source. LinkURL, if set, is
// the store page the block's "Show all" button opens.
type homeBlock struct {
	ID      string `json:"id"`
	Kind    string `json:"kind"`
	Title   string `json:"title,omitempty"`
	Source  string `json:"source"`
	LinkURL string `json:"linkUrl,omitempty"`
}

var homeLayout = []homeBlock{
	{ID: "banner", Kind: "banner", Source: "/api/home/banners"},
	{ID: "categories", Kind: "categories", Source: "/api/home/categories"},
	{ID: "best-sellers", Kind: "product-rail", Title: "Best sellers", Source: "/api/home/best-sellers", LinkURL: "/store?sort=best-selling"},
	{ID: "deals", Kind: "product-rail", Title: "Deals", Source: "/api/home/deals", LinkURL: "/store?sort=discount"},
	{ID: "new-releases", Kind: "product-rail", Title: "New releases", Source: "/api/home/new-releases", LinkURL: "/store?sort=newest"},
}

func (s *Server) handleHome(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"blocks": homeLayout})
}

func (s *Server) handleBanners(w http.ResponseWriter, r *http.Request) {
	banners, err := catalog.ActiveBanners(r.Context(), s.db)
	respondList(w, r, "banners", banners, err)
}

func (s *Server) handleCategories(w http.ResponseWriter, r *http.Request) {
	categories, err := catalog.Categories(r.Context(), s.db)
	respondList(w, r, "categories", categories, err)
}

func (s *Server) handleBestSellers(w http.ResponseWriter, r *http.Request) {
	products, err := catalog.BestSellers(r.Context(), s.db, railSize)
	respondList(w, r, "products", products, err)
}

func (s *Server) handleDeals(w http.ResponseWriter, r *http.Request) {
	products, err := catalog.Deals(r.Context(), s.db, railSize)
	respondList(w, r, "products", products, err)
}

func (s *Server) handleNewReleases(w http.ResponseWriter, r *http.Request) {
	products, err := catalog.NewReleases(r.Context(), s.db, railSize)
	respondList(w, r, "products", products, err)
}

// respondList writes {key: items}, with [] rather than null when there are
// none, or a 500 if loading them failed.
func respondList[T any](w http.ResponseWriter, r *http.Request, key string, items []T, err error) {
	if err != nil && errors.Is(err, context.Canceled) && r.Context().Err() != nil {
		// The client went away; nobody is left to answer.
		return
	}
	if err != nil {
		slog.Error("load "+key, "path", r.URL.Path, "error", err)
		writeError(w, http.StatusInternalServerError, "could not load "+key)
		return
	}
	if items == nil {
		items = []T{}
	}
	writeJSON(w, http.StatusOK, map[string]any{key: items})
}
