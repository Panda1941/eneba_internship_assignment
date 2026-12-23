package httpapi

import (
	"net/url"
	"strings"
	"testing"
)

func TestParseStoreQuery(t *testing.T) {
	values, _ := url.ParseQuery("q=+witcher+&platform=steam&platform=gog&minPrice=0&maxPrice=1500&sort=price-asc&page=2")
	query, err := parseStoreQuery(values)
	if err != nil {
		t.Fatalf("parseStoreQuery: %v", err)
	}
	if query.Search != "witcher" || len(query.Platforms) != 2 || *query.MinCents != 0 || *query.MaxCents != 1500 || query.Page != 2 {
		t.Errorf("parsed %+v", query)
	}

	for _, bad := range []string{
		"sort=random", "page=0", "page=x", "page=99999999999", "minPrice=-1", "maxPrice=1.5",
		"q=%00", "q=%ff", "platform=%00", "q=" + strings.Repeat("a", maxQueryLength+1),
		strings.Repeat("genre=a&", maxFilterValues+1),
	} {
		values, _ := url.ParseQuery(bad)
		if _, err := parseStoreQuery(values); err == nil {
			t.Errorf("parseStoreQuery(%.40q) accepted, want an error", bad)
		}
	}
}
