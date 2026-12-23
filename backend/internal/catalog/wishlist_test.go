package catalog

import (
	"errors"
	"testing"
)

func TestWishlist(t *testing.T) {
	tx := beginTx(t)
	ctx := t.Context()
	seller := insertSeller(t, tx, "Seller")
	listed(t, tx, seller, "in-stock", nil, nil, 1000)
	soldOut := insertProduct(t, tx, "sold-out", "steam", "global", "game", nil, nil)
	insertOffer(t, tx, soldOut, seller, 500, 0)
	ana, ben := insertUser(t, tx), insertUser(t, tx)

	check := func(what string, got WishlistStatus, err error, want WishlistStatus) {
		t.Helper()
		if err != nil || got != want {
			t.Errorf("%s = %+v, %v, want %+v", what, got, err, want)
		}
	}

	status, err := ProductWishlistStatus(ctx, tx, 0, "in-stock")
	check("nobody's product", status, err, WishlistStatus{})
	status, err = AddToWishlist(ctx, tx, ana, "in-stock")
	check("ana adds", status, err, WishlistStatus{Count: 1, Wishlisted: true})
	status, err = AddToWishlist(ctx, tx, ana, "in-stock")
	check("ana adds again", status, err, WishlistStatus{Count: 1, Wishlisted: true})
	status, err = AddToWishlist(ctx, tx, ben, "in-stock")
	check("ben adds", status, err, WishlistStatus{Count: 2, Wishlisted: true})
	status, err = AddToWishlist(ctx, tx, ana, "sold-out")
	check("ana adds a sold-out product", status, err, WishlistStatus{Count: 1, Wishlisted: true})
	status, err = ProductWishlistStatus(ctx, tx, 0, "in-stock")
	check("a guest looks", status, err, WishlistStatus{Count: 2})

	// now() is the same for the whole transaction, so set the order by hand.
	if _, err := tx.Exec(ctx, `UPDATE wishlist_items SET created_at = now() + interval '1 minute' WHERE product_id = $1`, soldOut); err != nil {
		t.Fatal(err)
	}
	products, err := Wishlist(ctx, tx, ana)
	if err != nil || len(products) != 2 {
		t.Fatalf("ana's wishlist = %+v, %v, want 2 products", products, err)
	}
	if p := products[0]; p.Slug != "sold-out" || p.PriceCents != nil {
		t.Errorf("first = %s at %v, want sold-out without a price", p.Slug, p.PriceCents)
	}
	if p := products[1]; p.Slug != "in-stock" || p.PriceCents == nil || *p.PriceCents != 1000 {
		t.Errorf("second = %s at %v, want in-stock at 1000", p.Slug, p.PriceCents)
	}

	status, err = RemoveFromWishlist(ctx, tx, ana, "in-stock")
	check("ana removes", status, err, WishlistStatus{Count: 1})
	status, err = ProductWishlistStatus(ctx, tx, ben, "in-stock")
	check("ben still has it", status, err, WishlistStatus{Count: 1, Wishlisted: true})

	if _, err := AddToWishlist(ctx, tx, ana, "no-such-product"); !errors.Is(err, ErrNotFound) {
		t.Errorf("adding an unknown product: %v, want ErrNotFound", err)
	}
}
