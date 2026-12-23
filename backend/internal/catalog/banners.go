package catalog

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// Banner is one slide of the homepage carousel.
type Banner struct {
	ID             int64  `json:"id"`
	Title          string `json:"title"`
	ImageURL       string `json:"imageUrl"`
	ImageNarrowURL string `json:"imageNarrowUrl"`
	LinkURL        string `json:"linkUrl"`
}

// ActiveBanners returns the active banners in carousel order.
func ActiveBanners(ctx context.Context, db Querier) ([]Banner, error) {
	rows, err := db.Query(ctx, `
		SELECT id, title, image_url, image_narrow_url, link_url
		FROM banners
		WHERE active
		ORDER BY position, id`)
	if err != nil {
		return nil, fmt.Errorf("query banners: %w", err)
	}
	banners, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Banner])
	if err != nil {
		return nil, fmt.Errorf("read banners: %w", err)
	}
	return banners, nil
}
