package httpapi

import (
	"context"
	"errors"
	"net/http"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/auth"
	"github.com/Panda1941/eneba_internship_assignment/backend/internal/catalog"
)

func (s *Server) handleWishlist(w http.ResponseWriter, r *http.Request, user auth.User) {
	products, err := catalog.Wishlist(r.Context(), s.db, user.ID)
	respondList(w, r, "products", products, err)
}

// handleWishlistStatus also answers guests, who see the count.
func (s *Server) handleWishlistStatus(w http.ResponseWriter, r *http.Request) {
	user, err := auth.SessionUser(r.Context(), s.db, bearerToken(r))
	if err != nil && !errors.Is(err, auth.ErrNoSession) {
		serverError(w, r, "check session", err)
		return
	}
	status, err := catalog.ProductWishlistStatus(r.Context(), s.db, user.ID, r.PathValue("slug"))
	respondWishlistStatus(w, r, status, err)
}

type wishlistChange func(ctx context.Context, db catalog.Execer, userID int64, slug string) (catalog.WishlistStatus, error)

// handleWishlistChange answers with the product's status after the change.
func (s *Server) handleWishlistChange(change wishlistChange) http.HandlerFunc {
	return s.requireUser(func(w http.ResponseWriter, r *http.Request, user auth.User) {
		status, err := change(r.Context(), s.db, user.ID, r.PathValue("slug"))
		respondWishlistStatus(w, r, status, err)
	})
}

func respondWishlistStatus(w http.ResponseWriter, r *http.Request, status catalog.WishlistStatus, err error) {
	if errors.Is(err, catalog.ErrNotFound) {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	respondValue(w, r, "wishlist", status, err)
}
