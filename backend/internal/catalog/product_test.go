package catalog

import (
	"errors"
	"reflect"
	"testing"
)

func TestProductBySlugOffers(t *testing.T) {
	tx := beginTx(t)
	ctx := t.Context()
	dear := insertSeller(t, tx, "dear")
	cheap := insertSeller(t, tx, "cheap")
	soldOut := insertSeller(t, tx, "sold-out")
	better := insertSeller(t, tx, "better-rated")
	if _, err := tx.Exec(ctx, `UPDATE sellers SET rating = 4.90 WHERE id = $1`, better); err != nil {
		t.Fatalf("set rating: %v", err)
	}

	product := insertProduct(t, tx, "p", "steam", "europe", "dlc", date(2022, 2, 25), intPtr(1000))
	insertOffer(t, tx, product, dear, 900, 1)
	cheapOffer := insertOffer(t, tx, product, cheap, 500, 2)
	// Reserved and sold keys are not stock.
	insertKeys(t, tx, cheapOffer, "reserved", 3)
	insertKeys(t, tx, cheapOffer, "sold", 4)
	insertKeys(t, tx, insertOffer(t, tx, product, soldOut, 100, 0), "sold", 1)
	// Same price as "dear", but a better rating: listed before it.
	insertOffer(t, tx, product, better, 900, 5)
	// Another product's offer must not leak in.
	insertOffer(t, tx, insertProduct(t, tx, "other", "steam", "global", "game", nil, nil), cheap, 1, 1)

	got, err := ProductBySlug(ctx, tx, "p")
	if err != nil {
		t.Fatalf("ProductBySlug: %v", err)
	}
	type row struct {
		seller       string
		price, stock int
	}
	var rows []row
	for _, o := range got.Offers {
		rows = append(rows, row{o.Seller.Name, o.PriceCents, o.Stock})
	}
	want := []row{{"cheap", 500, 2}, {"better-rated", 900, 5}, {"dear", 900, 1}}
	if !reflect.DeepEqual(rows, want) {
		t.Errorf("offers = %+v, want %+v", rows, want)
	}
	if got.ReleaseDate == nil || *got.ReleaseDate != "2022-02-25" {
		t.Errorf("ReleaseDate = %v, want 2022-02-25", got.ReleaseDate)
	}
	if got.Activation.Notice == "" {
		t.Error("a DLC should carry a base game notice")
	}
}

func TestProductBySlugWithoutStockOrMatch(t *testing.T) {
	tx := beginTx(t)
	insertProduct(t, tx, "bare", "steam", "global", "game", nil, nil)

	got, err := ProductBySlug(t.Context(), tx, "bare")
	if err != nil {
		t.Fatalf("ProductBySlug: %v", err)
	}
	// Empty lists must encode as [], not null.
	if got.Offers == nil || len(got.Offers) != 0 || got.Screenshots == nil || got.Genres == nil {
		t.Errorf("want empty, non-nil lists, got %+v", got)
	}

	if _, err := ProductBySlug(t.Context(), tx, "missing"); !errors.Is(err, ErrNotFound) {
		t.Errorf("missing slug: err = %v, want ErrNotFound", err)
	}
}

func TestRelatedProducts(t *testing.T) {
	tx := beginTx(t)
	seller := insertSeller(t, tx, "seller")
	add := func(slug, platform string, stock int, genres ...string) {
		id := insertProduct(t, tx, slug, platform, "global", "game", nil, nil)
		if _, err := tx.Exec(t.Context(), `UPDATE products SET genres = $1 WHERE id = $2`, genres, id); err != nil {
			t.Fatalf("set genres: %v", err)
		}
		insertOffer(t, tx, id, seller, 500, stock)
	}
	add("current", "steam", 1, "RPG", "Action")
	add("one-genre", "steam", 1, "RPG", "Racing")
	add("both-other-platform", "gog", 1, "Action", "RPG")
	add("both-same-platform", "steam", 1, "RPG", "Action")
	add("no-stock", "steam", 0, "RPG", "Action")
	add("unrelated", "steam", 1, "Racing")

	got, err := RelatedProducts(t.Context(), tx, "current", 10)
	if err != nil {
		t.Fatalf("RelatedProducts: %v", err)
	}
	want := []string{"both-same-platform", "both-other-platform", "one-genre"}
	if !reflect.DeepEqual(slugs(got), want) {
		t.Errorf("RelatedProducts = %v, want %v", slugs(got), want)
	}
}

func TestOffersByID(t *testing.T) {
	tx := beginTx(t)
	seller := insertSeller(t, tx, "seller")
	inStock := insertOffer(t, tx, insertProduct(t, tx, "a", "steam", "global", "game", nil, nil), seller, 500, 3)
	soldOut := insertOffer(t, tx, insertProduct(t, tx, "b", "steam", "global", "game", nil, nil), seller, 700, 0)

	got, err := OffersByID(t.Context(), tx, []int64{soldOut, inStock, 999999})
	if err != nil {
		t.Fatalf("OffersByID: %v", err)
	}
	if len(got) != 2 {
		t.Fatalf("got %d offers, want 2: %+v", len(got), got)
	}
	if got[0].Product.Slug != "a" || got[0].Stock != 3 || got[0].PriceCents != 500 {
		t.Errorf("in-stock offer = %+v", got[0])
	}
	if got[1].Product.Slug != "b" || got[1].Stock != 0 {
		t.Errorf("sold-out offer = %+v, want stock 0", got[1])
	}
}

func TestOffersByIDAlternative(t *testing.T) {
	tx := beginTx(t)
	product := insertProduct(t, tx, "a", "steam", "global", "game", nil, nil)
	soldOut := insertOffer(t, tx, product, insertSeller(t, tx, "sold out"), 500, 0)
	insertOffer(t, tx, product, insertSeller(t, tx, "cheaper but empty"), 510, 0)
	inCart := insertOffer(t, tx, product, insertSeller(t, tx, "in the cart"), 520, 1)
	next := insertOffer(t, tx, product, insertSeller(t, tx, "next"), 600, 1)

	for _, test := range []struct {
		ids  []int64
		want *int64
	}{
		{[]int64{soldOut}, &inCart},
		{[]int64{soldOut, inCart}, &next},
		{[]int64{soldOut, inCart, next}, nil},
	} {
		got, err := OffersByID(t.Context(), tx, test.ids)
		if err != nil {
			t.Fatal(err)
		}
		alternative := got[0].Alternative
		if (alternative == nil) != (test.want == nil) || alternative != nil && alternative.ID != *test.want {
			t.Errorf("ids %v: alternative = %+v, want id %v", test.ids, alternative, test.want)
		}
	}
}
