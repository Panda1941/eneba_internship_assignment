package catalog

import (
	"context"
	"fmt"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

// Sort orders of the store page.
const (
	SortRelevance   = "relevance"
	SortBestSelling = "best-selling"
	SortDiscount    = "discount"
	SortNewest      = "newest"
	SortPriceAsc    = "price-asc"
	SortPriceDesc   = "price-desc"
)

// Best match first; used on its own as the tie-breaker for equal prices, dates and discounts.
const bestMatchOrder = `l.score DESC, (l.type = 'game') DESC, coalesce(s.sold, 0) DESC, length(l.name), l.id`

var sortOrders = map[string]string{
	SortRelevance:   bestMatchOrder,
	SortBestSelling: `coalesce(s.sold, 0) DESC, ` + bestMatchOrder,
	SortDiscount:    `greatest(l.msrp_cents - l.price_cents, 0)::numeric / l.msrp_cents DESC NULLS LAST, ` + bestMatchOrder,
	// Upcoming games have a date too, but they aren't the newest releases.
	SortNewest:    `(l.release_date <= current_date) DESC NULLS LAST, l.release_date DESC, ` + bestMatchOrder,
	SortPriceAsc:  `l.price_cents, ` + bestMatchOrder,
	SortPriceDesc: `l.price_cents DESC, ` + bestMatchOrder,
}

// ValidSort reports whether the store page can sort by value.
func ValidSort(value string) bool {
	_, ok := sortOrders[value]
	return ok
}

// StoreQuery is what the store page asks for. Values within one filter are
// alternatives (Steam or GOG); different filters all have to hold.
type StoreQuery struct {
	Search    string
	Platforms []string
	Regions   []string
	Types     []string
	Genres    []string
	MinCents  *int
	MaxCents  *int
	// Sort defaults to relevance for a search and best-selling otherwise.
	Sort     string
	Page     int
	PageSize int
}

// StorePage is one page of the matching products and the filters that fit them.
type StorePage struct {
	Products  []ProductSummary `json:"products"`
	Total     int              `json:"total"`
	Page      int              `json:"page"`
	PageCount int              `json:"pageCount"`
	Sort      string           `json:"sort"`
	// CorrectedQuery is what was searched for instead, when a typo was fixed.
	CorrectedQuery string `json:"correctedQuery,omitempty"`
	Facets         Facets `json:"facets"`
}

// Facets are the filter options. Each count is what picking that option would
// show given the search and the other filters.
type Facets struct {
	Types     []FacetOption `json:"types"`
	Platforms []FacetOption `json:"platforms"`
	Regions   []FacetOption `json:"regions"`
	Genres    []FacetOption `json:"genres"`
	// Price is the range of the products the other filters leave, or null if none.
	Price *PriceRange `json:"price"`
}

type FacetOption struct {
	Value string `json:"value"`
	Label string `json:"label"`
	Count int    `json:"count"`
}

type PriceRange struct {
	MinCents int `json:"minCents"`
	MaxCents int `json:"maxCents"`
}

// Browse returns a page of the catalog. A page past the end returns the last one.
func Browse(ctx context.Context, db Querier, q StoreQuery) (StorePage, error) {
	if q.Sort == "" {
		q.Sort = SortBestSelling
		if q.Search != "" {
			q.Sort = SortRelevance
		}
	}
	result := StorePage{Products: []ProductSummary{}, Page: 1, PageCount: 1, Sort: q.Sort}

	var found *search
	if q.Search != "" {
		var err error
		if found, err = resolveSearch(ctx, db, q.Search); err != nil {
			return result, err
		}
		if found.matchesNothing() {
			result.Facets = facetsFrom(nil, q)
			return result, nil
		}
	}

	var err error
	if result.Total, result.Facets, err = facets(ctx, db, q, found); err != nil {
		return result, err
	}
	if result.Total == 0 {
		return result, nil
	}
	result.PageCount = (result.Total + q.PageSize - 1) / q.PageSize
	result.Page = min(max(q.Page, 1), result.PageCount)

	var args queryArgs
	listed := listedMatching(found, &args)
	filters := q.filters(&args)
	result.Products, err = querySummaries(ctx, db, "store products", `
		WITH `+listed+`,
		`+sales+`
		SELECT `+summaryColumns+`
		FROM listed l
		LEFT JOIN sales s ON s.product_id = l.id
		WHERE `+strings.Join(filters[:], " AND ")+`
		ORDER BY `+sortOrders[q.Sort]+`
		LIMIT `+args.add(q.PageSize)+` OFFSET `+args.add((result.Page-1)*q.PageSize), args...)
	if err != nil {
		return result, err
	}
	if found != nil {
		result.CorrectedQuery, err = found.correctionFor(ctx, db)
	}
	return result, err
}

// Suggestions is what the search box shows while the visitor types.
type Suggestions struct {
	// Queries are searches to pick from: the matching games' plain titles.
	Queries  []string         `json:"queries"`
	Products []ProductSummary `json:"products"`
	Total    int              `json:"total"`
}

// platformSuffix is the end of a product name, such as " Steam Key GLOBAL".
// product_search_words (migration 00005) cuts it off the same way.
const platformSuffix = `\s(Steam|Epic Games|GOG\.com|EA App|Ubisoft Connect|Xbox Live|PSN|Nintendo eShop) Key(\s.*)?$`

// Suggest returns the best matches for a search and how many there are in all.
func Suggest(ctx context.Context, db Querier, query string, queryLimit, productLimit int) (Suggestions, error) {
	result := Suggestions{Queries: []string{}, Products: []ProductSummary{}}
	found, err := resolveSearch(ctx, db, query)
	if err != nil || found.matchesNothing() {
		return result, err
	}

	var args queryArgs
	rows, err := db.Query(ctx, `WITH `+listedMatching(found, &args)+` SELECT count(*) FROM listed`, args...)
	if err != nil {
		return result, fmt.Errorf("count suggestions: %w", err)
	}
	if result.Total, err = pgx.CollectExactlyOneRow(rows, pgx.RowTo[int]); err != nil {
		return result, fmt.Errorf("count suggestions: %w", err)
	}

	// One title covers every platform and region of a game. The query itself is
	// left out: searching for it is what the visitor is already doing.
	args = nil
	rows, err = db.Query(ctx, `
		WITH `+listedMatching(found, &args)+`,
		`+sales+`
		SELECT search_normalize(regexp_replace(l.name, `+args.add(platformSuffix)+`, '')) AS title
		FROM listed l
		LEFT JOIN sales s ON s.product_id = l.id
		GROUP BY title
		HAVING search_normalize(regexp_replace(min(l.name), `+args.add(platformSuffix)+`, '')) <> search_normalize(`+args.add(query)+`)
		ORDER BY max(l.score) DESC, bool_or(l.type = 'game') DESC, coalesce(sum(s.sold), 0) DESC, title
		LIMIT `+args.add(queryLimit), args...)
	if err != nil {
		return result, fmt.Errorf("query suggested searches: %w", err)
	}
	if result.Queries, err = pgx.CollectRows(rows, pgx.RowTo[string]); err != nil {
		return result, fmt.Errorf("read suggested searches: %w", err)
	}

	args = nil
	result.Products, err = querySummaries(ctx, db, "suggestions", `
		WITH `+listedMatching(found, &args)+`,
		`+sales+`
		SELECT `+summaryColumns+`
		FROM listed l
		LEFT JOIN sales s ON s.product_id = l.id
		ORDER BY `+bestMatchOrder+`
		LIMIT `+args.add(productLimit), args...)
	return result, err
}

// listedMatching is listedProducts narrowed to a search (nil for the whole
// catalog), with the genres and match score the store needs.
func listedMatching(s *search, args *queryArgs) string {
	where, score := "true", "0"
	if s != nil {
		where, score = s.where(args), s.score(args)
	}
	return listedWhere(where, "p.genres, "+score+" AS score")
}

// The filters in the order StoreQuery.filters returns them.
const (
	filterType = iota
	filterPlatform
	filterRegion
	filterGenre
	filterPrice
	filterCount
)

// filters returns one SQL condition on l per filter; an unused filter is true.
func (q StoreQuery) filters(args *queryArgs) [filterCount]string {
	oneOf := func(column string, values []string) string {
		if len(values) == 0 {
			return "true"
		}
		return column + " = ANY(" + args.add(values) + "::text[])"
	}
	conditions := [filterCount]string{
		filterType:     oneOf("l.type", q.Types),
		filterPlatform: oneOf("l.platform", q.Platforms),
		filterRegion:   oneOf("l.region", q.Regions),
		filterGenre:    "true",
		filterPrice:    "true",
	}
	if len(q.Genres) > 0 {
		conditions[filterGenre] = "l.genres && " + args.add(q.Genres) + "::text[]"
	}
	var price []string
	if q.MinCents != nil {
		price = append(price, "l.price_cents >= "+args.add(*q.MinCents))
	}
	if q.MaxCents != nil {
		price = append(price, "l.price_cents <= "+args.add(*q.MaxCents))
	}
	if len(price) > 0 {
		conditions[filterPrice] = "(" + strings.Join(price, " AND ") + ")"
	}
	return conditions
}

type facetCount struct {
	kind  string
	value string
	count int
}

// facets counts the products behind every filter option in one query, along
// with the total. Each option ignores its own filter, so choosing Steam still
// shows how many GOG would add.
func facets(ctx context.Context, db Querier, q StoreQuery, found *search) (int, Facets, error) {
	var args queryArgs
	listed := listedMatching(found, &args)
	filters := q.filters(&args)
	others := func(own int) string {
		var rest []string
		for i := range filters {
			if i != own {
				rest = append(rest, fmt.Sprintf("f%d", i))
			}
		}
		return strings.Join(rest, " AND ")
	}
	var flags []string
	for i, condition := range filters {
		flags = append(flags, fmt.Sprintf("%s AS f%d", condition, i))
	}

	rows, err := db.Query(ctx, `
		WITH `+listed+`,
		flagged AS MATERIALIZED (
			SELECT l.type, l.platform, l.region, l.genres, l.price_cents, `+strings.Join(flags, ", ")+`
			FROM listed l
		)
		SELECT 'total', '', count(*) FROM flagged WHERE `+others(filterCount)+`
		UNION ALL SELECT 'type', type, count(*) FROM flagged WHERE `+others(filterType)+` GROUP BY type
		UNION ALL SELECT 'platform', platform, count(*) FROM flagged WHERE `+others(filterPlatform)+` GROUP BY platform
		UNION ALL SELECT 'region', region, count(*) FROM flagged WHERE `+others(filterRegion)+` GROUP BY region
		UNION ALL SELECT 'genre', genre, count(*) FROM flagged, unnest(genres) AS genre WHERE `+others(filterGenre)+` GROUP BY genre
		UNION ALL SELECT 'min', '', min(price_cents) FROM flagged WHERE `+others(filterPrice)+` HAVING count(*) > 0
		UNION ALL SELECT 'max', '', max(price_cents) FROM flagged WHERE `+others(filterPrice)+` HAVING count(*) > 0`,
		args...)
	if err != nil {
		return 0, Facets{}, fmt.Errorf("query filters: %w", err)
	}
	counts, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (facetCount, error) {
		var c facetCount
		err := row.Scan(&c.kind, &c.value, &c.count)
		return c, err
	})
	if err != nil {
		return 0, Facets{}, fmt.Errorf("read filters: %w", err)
	}

	total := 0
	for _, c := range counts {
		if c.kind == "total" {
			total = c.count
		}
	}
	return total, facetsFrom(counts, q), nil
}

// facetsFrom labels and orders the counted options. A selected option stays in
// the list at zero, so the visitor can still switch it off.
func facetsFrom(counts []facetCount, q StoreQuery) Facets {
	collect := func(kind string, known []option, selected []string) []FacetOption {
		byValue := map[string]int{}
		for _, value := range selected {
			byValue[value] = 0
		}
		for _, c := range counts {
			if c.kind == kind {
				byValue[c.value] = c.count
			}
		}
		options := []FacetOption{}
		for value, count := range byValue {
			options = append(options, FacetOption{Value: value, Label: label(known, value), Count: count})
		}
		slices.SortFunc(options, func(a, b FacetOption) int {
			if d := position(known, a.Value) - position(known, b.Value); d != 0 {
				return d
			}
			return strings.Compare(a.Label, b.Label)
		})
		return options
	}

	facets := Facets{
		Types:     collect("type", types, q.Types),
		Platforms: collect("platform", platforms, q.Platforms),
		Regions:   collect("region", regions, q.Regions),
		Genres:    collect("genre", nil, q.Genres),
	}
	for _, c := range counts {
		if facets.Price == nil && (c.kind == "min" || c.kind == "max") {
			facets.Price = &PriceRange{}
		}
		switch c.kind {
		case "min":
			facets.Price.MinCents = c.count
		case "max":
			facets.Price.MaxCents = c.count
		}
	}
	return facets
}

// position is value's place among options, or after them all if it isn't one.
func position(options []option, value string) int {
	if i := slices.IndexFunc(options, func(o option) bool { return o.value == value }); i >= 0 {
		return i
	}
	return len(options)
}
