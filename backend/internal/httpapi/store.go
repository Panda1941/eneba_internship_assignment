package httpapi

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"github.com/Panda1941/eneba_internship_assignment/backend/internal/catalog"
)

const (
	storePageSize     = 24
	suggestedQueries  = 5
	suggestedProducts = 6
	maxQueryLength    = 100
	maxFilterValues   = 30
	// maxPriceCents and maxPage keep the numbers within what the database can hold.
	maxPriceCents = 100_000_000
	maxPage       = 1_000_000
)

// handleStore answers GET /api/products, for example
// ?q=witcher&platform=steam&platform=gog&minPrice=500&sort=price-asc&page=2.
// Prices are in cents.
func (s *Server) handleStore(w http.ResponseWriter, r *http.Request) {
	query, err := parseStoreQuery(r.URL.Query())
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	page, err := catalog.Browse(r.Context(), s.db, query)
	respondValue(w, r, "products", page, err)
}

// handleSuggestions answers GET /api/search/suggestions?q=… while the visitor types.
func (s *Server) handleSuggestions(w http.ResponseWriter, r *http.Request) {
	query, err := parseSearch(r.URL.Query())
	if err == nil && query == "" {
		err = errors.New("q is required")
	}
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	suggestions, err := catalog.Suggest(r.Context(), s.db, query, suggestedQueries, suggestedProducts)
	respondValue(w, r, "suggestions", suggestions, err)
}

func (s *Server) handleSettings(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, catalog.StoreSettings)
}

func respondValue(w http.ResponseWriter, r *http.Request, what string, value any, err error) {
	switch {
	case err != nil && errors.Is(err, context.Canceled) && r.Context().Err() != nil:
		// The client went away; nobody is left to answer.
	case err != nil:
		slog.Error("load "+what, "path", r.URL.Path, "error", err)
		writeError(w, http.StatusInternalServerError, "could not load "+what)
	default:
		writeJSON(w, http.StatusOK, value)
	}
}

func parseStoreQuery(values url.Values) (catalog.StoreQuery, error) {
	query := catalog.StoreQuery{Sort: values.Get("sort"), Page: 1, PageSize: storePageSize}
	var err error
	if query.Search, err = parseSearch(values); err != nil {
		return query, err
	}
	if query.Sort != "" && !catalog.ValidSort(query.Sort) {
		return query, errors.New("unknown sort")
	}

	for name, target := range map[string]*[]string{
		"platform": &query.Platforms,
		"region":   &query.Regions,
		"type":     &query.Types,
		"genre":    &query.Genres,
	} {
		if len(values[name]) > maxFilterValues {
			return query, fmt.Errorf("at most %d values for %s", maxFilterValues, name)
		}
		for _, value := range values[name] {
			if !validText(value) {
				return query, fmt.Errorf("%s is not valid text", name)
			}
		}
		*target = values[name]
	}

	if query.MinCents, err = parseNumber(values, "minPrice", 0, maxPriceCents); err != nil {
		return query, err
	}
	if query.MaxCents, err = parseNumber(values, "maxPrice", 0, maxPriceCents); err != nil {
		return query, err
	}
	page, err := parseNumber(values, "page", 1, maxPage)
	if err != nil {
		return query, err
	}
	if page != nil {
		query.Page = *page
	}
	return query, nil
}

func parseSearch(values url.Values) (string, error) {
	query := strings.TrimSpace(values.Get("q"))
	if !validText(query) {
		return "", errors.New("q is not valid text")
	}
	if len([]rune(query)) > maxQueryLength {
		return "", fmt.Errorf("q can be at most %d characters", maxQueryLength)
	}
	return query, nil
}

// validText rejects what Postgres refuses to store as text.
func validText(value string) bool {
	return strings.ToValidUTF8(value, "") == value && !strings.ContainsRune(value, 0)
}

// parseNumber reads an optional whole number; nil means the parameter is absent.
func parseNumber(values url.Values, name string, lowest, highest int) (*int, error) {
	value := values.Get(name)
	if value == "" {
		return nil, nil
	}
	number, err := strconv.Atoi(value)
	if err != nil || number < lowest || number > highest {
		return nil, fmt.Errorf("%s must be a whole number from %d to %d", name, lowest, highest)
	}
	return &number, nil
}
