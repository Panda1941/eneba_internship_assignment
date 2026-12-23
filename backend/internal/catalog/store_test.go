package catalog

import (
	"reflect"
	"slices"
	"testing"

	"github.com/jackc/pgx/v5"
)

// insertNamed adds a listed product with a real-looking name, which search reads.
func insertNamed(t *testing.T, tx pgx.Tx, seller int64, slug, name, platform, region, typ string, genres []string, price int) {
	t.Helper()
	var id int64
	err := tx.QueryRow(t.Context(), `
		INSERT INTO products (slug, name, image_url, platform, region, type, genres)
		VALUES ($1, $2, 'https://img.test/x.jpg', $3, $4, $5, $6) RETURNING id`,
		slug, name, platform, region, typ, genres).Scan(&id)
	if err != nil {
		t.Fatalf("insert product %s: %v", slug, err)
	}
	insertOffer(t, tx, id, seller, price, 1)
}

func seedStore(t *testing.T, tx pgx.Tx) {
	t.Helper()
	seller := insertSeller(t, tx, "seller")
	rpg, action := []string{"RPG"}, []string{"Action"}
	insertNamed(t, tx, seller, "elden-dlc", "Elden Ring: Shadow of the Erdtree Steam Key GLOBAL", "steam", "global", "dlc", rpg, 3000)
	insertNamed(t, tx, seller, "elden", "Elden Ring Steam Key GLOBAL", "steam", "global", "game", rpg, 4000)
	insertNamed(t, tx, seller, "gta", "Grand Theft Auto V PSN Key EUROPE", "psn", "europe", "game", action, 1500)
	insertNamed(t, tx, seller, "civ", "Sid Meier's Civilization VI Epic Games Key GLOBAL", "epic", "global", "game", []string{"Strategy"}, 1000)
	insertNamed(t, tx, seller, "spider", "Marvel's Spider-Man Remastered Steam Key GLOBAL", "steam", "global", "game", action, 2500)
	insertNamed(t, tx, seller, "skyrim", "The Elder Scrolls V: Skyrim Special Edition Steam Key GLOBAL", "steam", "global", "game", rpg, 2000)
	insertNamed(t, tx, seller, "witcher", "The Witcher 3: Wild Hunt GOG.com Key GLOBAL", "gog", "global", "game", rpg, 900)
	insertNamed(t, tx, seller, "monster", "Monster Hunter: World Steam Key GLOBAL", "steam", "global", "game", action, 1400)
	insertNamed(t, tx, seller, "war", "God of War Steam Key GLOBAL", "steam", "global", "game", action, 1900)
	insertNamed(t, tx, seller, "hogwarts", "Hogwarts Legacy Steam Key EUROPE", "steam", "europe", "game", rpg, 1100)
	insertNamed(t, tx, seller, "red-dead", "Red Dead Redemption 2 Steam Key GLOBAL", "steam", "global", "game", action, 1700)
}

func TestSearch(t *testing.T) {
	tx := beginTx(t)
	seedStore(t, tx)

	tests := []struct {
		query     string
		want      []string
		corrected string
	}{
		// Partial names, punctuation, joined and split words. The game comes before its DLC.
		{"elden ring", []string{"elden", "elden-dlc"}, ""},
		{"ELDEN r", []string{"elden", "elden-dlc"}, ""},
		{"eldenring", []string{"elden", "elden-dlc"}, ""},
		{"Élden  ring!", []string{"elden", "elden-dlc"}, ""},
		{"spiderman", []string{"spider"}, ""},
		{"spider man", []string{"spider"}, ""},
		{"sid meier’s", []string{"civ"}, ""},
		// Initials, numerals and platform names.
		{"gta", []string{"gta"}, ""},
		{"gta5", []string{"gta"}, ""},
		{"gta v", []string{"gta"}, ""},
		{"civ6", []string{"civ"}, ""},
		{"playstation", []string{"gta"}, ""},
		// Typos: missing, swapped, doubled and wrong letters.
		{"eldn ring", []string{"elden", "elden-dlc"}, "elden ring"},
		{"wicther", []string{"witcher"}, "witcher"},
		{"skirym", []string{"skyrim"}, "skyrim"},
		{"huntr world", []string{"monster"}, "hunter world"},
		{"read dead", []string{"red-dead"}, "red dead"},
		{"hogwarts legacu", []string{"hogwarts"}, "hogwarts legacy"},
		// Both words are real but no product has the two together.
		{"elder ring", []string{"elden", "elden-dlc"}, "elden ring"},
		// The start of a word beats the middle of one.
		{"war", []string{"war"}, ""},
		{"warts", []string{"hogwarts"}, ""},
		// Close numbers and unknown games are not typos.
		{"witcher 2", nil, ""},
		{"minecraft", nil, ""},
		{"???", nil, ""},
	}
	for _, tt := range tests {
		t.Run(tt.query, func(t *testing.T) {
			page, err := Browse(t.Context(), tx, StoreQuery{Search: tt.query, PageSize: 10})
			if err != nil {
				t.Fatalf("Browse: %v", err)
			}
			if got := slugs(page.Products); !slices.Equal(got, tt.want) || page.Total != len(tt.want) {
				t.Errorf("found %v (total %d), want %v", got, page.Total, tt.want)
			}
			if page.CorrectedQuery != tt.corrected {
				t.Errorf("CorrectedQuery = %q, want %q", page.CorrectedQuery, tt.corrected)
			}
			suggestions, err := Suggest(t.Context(), tx, tt.query, 5, 1)
			if err != nil {
				t.Fatalf("Suggest: %v", err)
			}
			if suggestions.Total != len(tt.want) || len(suggestions.Products) != min(1, len(tt.want)) {
				t.Errorf("Suggest = %+v, want total %d", suggestions, len(tt.want))
			}
		})
	}
}

func TestBrowseFiltersAndFacets(t *testing.T) {
	tx := beginTx(t)
	seedStore(t, tx)

	low, high := 1000, 2000
	page, err := Browse(t.Context(), tx, StoreQuery{
		Platforms: []string{"steam", "psn"}, Genres: []string{"Action"},
		MinCents: &low, MaxCents: &high, Sort: SortPriceDesc, PageSize: 10,
	})
	if err != nil {
		t.Fatalf("Browse: %v", err)
	}
	if got, want := slugs(page.Products), []string{"war", "red-dead", "gta", "monster"}; !slices.Equal(got, want) {
		t.Errorf("products = %v, want %v", got, want)
	}
	// Platform counts ignore the platform filter but keep genre and price.
	if want := []FacetOption{{"steam", "Steam", 3}, {"psn", "PlayStation", 1}}; !reflect.DeepEqual(page.Facets.Platforms, want) {
		t.Errorf("platforms = %+v, want %+v", page.Facets.Platforms, want)
	}
	if want := []FacetOption{{"Action", "Action", 4}, {"RPG", "RPG", 2}}; !reflect.DeepEqual(page.Facets.Genres[:2], want) {
		t.Errorf("genres = %+v, want %+v", page.Facets.Genres, want)
	}
	// The price range ignores the price filter.
	if want := (PriceRange{1400, 2500}); page.Facets.Price == nil || *page.Facets.Price != want {
		t.Errorf("price = %+v, want %+v", page.Facets.Price, want)
	}

	// A selected option with no products stays, so it can be switched off.
	page, err = Browse(t.Context(), tx, StoreQuery{Search: "minecraft", Platforms: []string{"gog"}, PageSize: 10})
	if err != nil {
		t.Fatalf("Browse: %v", err)
	}
	if want := []FacetOption{{"gog", "GOG", 0}}; !reflect.DeepEqual(page.Facets.Platforms, want) {
		t.Errorf("platforms without results = %+v, want %+v", page.Facets.Platforms, want)
	}
}

func TestBrowsePages(t *testing.T) {
	tx := beginTx(t)
	seedStore(t, tx)

	var seen []string
	for number := 1; number <= 3; number++ {
		page, err := Browse(t.Context(), tx, StoreQuery{Sort: SortPriceAsc, Page: number, PageSize: 4})
		if err != nil {
			t.Fatalf("Browse page %d: %v", number, err)
		}
		if page.Total != 11 || page.PageCount != 3 || page.Page != number {
			t.Errorf("page %d: total %d, page %d of %d", number, page.Total, page.Page, page.PageCount)
		}
		seen = append(seen, slugs(page.Products)...)
	}
	want := []string{"witcher", "civ", "hogwarts", "monster", "gta", "red-dead", "war", "skyrim", "spider", "elden-dlc", "elden"}
	if !slices.Equal(seen, want) {
		t.Errorf("pages together = %v, want %v", seen, want)
	}

	last, err := Browse(t.Context(), tx, StoreQuery{Sort: SortPriceAsc, Page: 99, PageSize: 4})
	if err != nil {
		t.Fatalf("Browse: %v", err)
	}
	if last.Page != 3 || len(last.Products) != 3 {
		t.Errorf("past the end: page %d with %d products, want the last page", last.Page, len(last.Products))
	}
}

func TestBrowseSorts(t *testing.T) {
	tx := beginTx(t)
	seedStore(t, tx)
	for sort := range sortOrders {
		page, err := Browse(t.Context(), tx, StoreQuery{Search: "elden", Sort: sort, PageSize: 10})
		if err != nil {
			t.Errorf("sort %s: %v", sort, err)
		} else if page.Total != 2 || page.Sort != sort {
			t.Errorf("sort %s: total %d, sort %q", sort, page.Total, page.Sort)
		}
	}
}

// A product nobody can buy must not stop a typo from being corrected.
func TestSearchIgnoresSoldOutProducts(t *testing.T) {
	tx := beginTx(t)
	seedStore(t, tx)
	// Sold out: "Elder Rings" fits "elder ring" literally, "Skirim" is closest to "skirym".
	for _, name := range []string{"Elder Rings Steam Key GLOBAL", "Skirim Steam Key GLOBAL"} {
		if _, err := tx.Exec(t.Context(), `
			INSERT INTO products (slug, name, image_url, platform, region, type)
			VALUES ($1, $1, 'x', 'steam', 'global', 'game')`, name); err != nil {
			t.Fatalf("insert %s: %v", name, err)
		}
	}
	for query, want := range map[string]string{"elder ring": "elden", "skirym": "skyrim"} {
		page, err := Browse(t.Context(), tx, StoreQuery{Search: query, PageSize: 1})
		if err != nil {
			t.Fatalf("Browse: %v", err)
		}
		if got := slugs(page.Products); !slices.Equal(got, []string{want}) {
			t.Errorf("%q found %v, want %s", query, got, want)
		}
	}
}

func TestSuggestedSearches(t *testing.T) {
	tx := beginTx(t)
	seedStore(t, tx)
	insertNamed(t, tx, insertSeller(t, tx, "other"), "elden-psn", "Elden Ring PSN Key EUROPE", "psn", "europe", "game", []string{"RPG"}, 3500)

	got, err := Suggest(t.Context(), tx, "eldn", 5, 5)
	if err != nil {
		t.Fatalf("Suggest: %v", err)
	}
	// Two platforms, one title. It comes before the DLC.
	if want := []string{"elden ring", "elden ring shadow of the erdtree"}; !slices.Equal(got.Queries, want) {
		t.Errorf("Queries = %q, want %q", got.Queries, want)
	}
	if typed, err := Suggest(t.Context(), tx, "Elden  Ring!", 5, 5); err != nil || slices.Contains(typed.Queries, "elden ring") {
		t.Errorf("suggests what was typed: %q (error %v)", typed.Queries, err)
	}
	for _, query := range got.Queries {
		if page, err := Browse(t.Context(), tx, StoreQuery{Search: query, PageSize: 5}); err != nil || page.Total == 0 {
			t.Errorf("suggested search %q finds %d products (error %v)", query, page.Total, err)
		}
	}
}

// Every product region has to activate somewhere, or its keys look unusable everywhere.
func TestSettingsCoverRegions(t *testing.T) {
	for _, region := range regions {
		if !slices.ContainsFunc(StoreSettings.Countries, func(c Country) bool { return slices.Contains(c.Regions, region.value) }) {
			t.Errorf("no country activates region %q", region.value)
		}
	}
}

func TestSplitUnknownStaysWithinLimit(t *testing.T) {
	got := splitUnknown([]term{{token: "a1b2c3d4e5f6"}, {token: "a1"}, {token: "g7"}})
	if want := []string{"a", "1", "b", "2", "c", "3", "d", "4"}; !slices.Equal(got, want) {
		t.Errorf("splitUnknown = %v, want %v", got, want)
	}
}
