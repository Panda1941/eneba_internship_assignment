package httpapi

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strconv"
	"strings"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/catalog"
)

// maxOfferIDs caps how many offers one request can ask for.
const maxOfferIDs = 100

func (s *Server) handleProduct(w http.ResponseWriter, r *http.Request) {
	product, err := catalog.ProductBySlug(r.Context(), s.db, r.PathValue("slug"))
	switch {
	case errors.Is(err, catalog.ErrNotFound):
		writeError(w, http.StatusNotFound, "product not found")
	case errors.Is(err, context.Canceled) && r.Context().Err() != nil:
		// The client went away; nobody is left to answer.
	case err != nil:
		slog.Error("load product", "path", r.URL.Path, "error", err)
		writeError(w, http.StatusInternalServerError, "could not load product")
	default:
		writeJSON(w, http.StatusOK, map[string]any{"product": product})
	}
}

func (s *Server) handleRelatedProducts(w http.ResponseWriter, r *http.Request) {
	products, err := catalog.RelatedProducts(r.Context(), s.db, r.PathValue("slug"), railSize)
	respondList(w, r, "products", products, err)
}

// handleOffers answers GET /api/offers?ids=1,2,3 for the cart, which stores
// only offer ids and quantities in the browser.
func (s *Server) handleOffers(w http.ResponseWriter, r *http.Request) {
	ids, err := parseIDs(r.URL.Query().Get("ids"))
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	offers, err := catalog.OffersByID(r.Context(), s.db, ids)
	respondList(w, r, "offers", offers, err)
}

func parseIDs(value string) ([]int64, error) {
	if value == "" {
		return nil, errors.New("ids is required, for example ids=1,2")
	}
	parts := strings.Split(value, ",")
	if len(parts) > maxOfferIDs {
		return nil, fmt.Errorf("at most %d ids per request", maxOfferIDs)
	}
	ids := make([]int64, 0, len(parts))
	for _, part := range parts {
		id, err := strconv.ParseInt(part, 10, 64)
		if err != nil || id < 1 {
			return nil, errors.New("ids must be positive whole numbers separated by commas")
		}
		ids = append(ids, id)
	}
	return ids, nil
}
