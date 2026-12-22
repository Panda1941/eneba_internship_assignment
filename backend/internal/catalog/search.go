package catalog

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"unicode"

	"github.com/jackc/pgx/v5"
)

const (
	maxSearchTokens = 8
	maxTokenLength  = 40
	// maxTermWords caps how many vocabulary words one query word can stand for.
	maxTermWords = 200
)

// How well a vocabulary word fits a query word. Results are ranked by the sum.
const (
	scoreExact  = 100
	scorePrefix = 70
	scoreTypo   = 50
	scoreInside = 30
)

// Words that say nothing about which game is meant. They are ignored unless
// the query has nothing else.
var fillerWords = []string{"the", "a", "an", "of", "and", "for", "key", "keys", "game", "games"}

// term is one query word and the vocabulary words it can stand for.
type term struct {
	token  string
	words  []string
	scores []int32
	// typo is set when words holds corrections of the token.
	typo bool
}

// search is a query resolved against the vocabulary. A product matches when it
// has at least one word of every term.
type search struct {
	terms []term
}

// matchesNothing reports whether some query word is unknown even allowing for typos.
func (s *search) matchesNothing() bool {
	return len(s.terms) == 0 || slices.ContainsFunc(s.terms, func(t term) bool { return len(t.words) == 0 })
}

// resolveSearch turns what the visitor typed into a search. Words are taken
// literally first: the start of a word or, failing that, any part of one. Typo
// matching applies only to words that match nothing, or to all of them if the
// literal reading finds no product.
func resolveSearch(ctx context.Context, db Querier, query string) (*search, error) {
	tokens, err := searchTokens(ctx, db, query)
	if err != nil {
		return nil, err
	}
	terms, err := literalTerms(ctx, db, tokens)
	if err != nil {
		return nil, err
	}

	// "civ6" is no word's start, but "civ" and "6" are.
	if split := splitUnknown(terms); !slices.Equal(split, tokens) {
		if terms, err = literalTerms(ctx, db, split); err != nil {
			return nil, err
		}
	}

	for i := range terms {
		if len(terms[i].words) == 0 {
			if terms[i], err = typoTerm(ctx, db, terms[i].token); err != nil {
				return nil, err
			}
		}
	}

	literal := &search{terms: withoutWeakMatches(terms)}
	if literal.matchesNothing() {
		return literal, nil
	}
	found, err := anyProduct(ctx, db, literal)
	if err != nil || found {
		return literal, err
	}

	// Every word exists, just never together: one may be a typo that happens to
	// be a real word.
	loose := make([]term, len(terms))
	for i, t := range terms {
		loose[i] = t
		if t.typo {
			continue
		}
		loose[i].typo = true
		fixed, err := typoTerm(ctx, db, t.token)
		if err != nil {
			return nil, err
		}
		loose[i].words = append(slices.Clone(t.words), fixed.words...)
		loose[i].scores = append(slices.Clone(t.scores), fixed.scores...)
	}
	return &search{terms: loose}, nil
}

// withoutWeakMatches drops the words that only contain a token where others
// start with it, so "war" finds God of War and not Hogwarts.
func withoutWeakMatches(terms []term) []term {
	strict := slices.Clone(terms)
	for i, t := range strict {
		if n := slices.Index(t.scores, scoreInside); n > 0 {
			strict[i].words, strict[i].scores = t.words[:n], t.scores[:n]
		}
	}
	return strict
}

// correction returns the query as understood, worded after a product it found,
// or "" if no typo was fixed. "read dead" is one edit from both "red dead" and
// "dead dead", so a word the query already has elsewhere is skipped.
func (s *search) correction(productWords []string) string {
	words := make([]string, len(s.terms))
	for i, t := range s.terms {
		words[i] = t.token
	}
	corrected := false
	for i, t := range s.terms {
		if !t.typo || slices.ContainsFunc(productWords, func(word string) bool { return strings.HasPrefix(word, t.token) }) {
			continue
		}
		for _, word := range t.words {
			if slices.Contains(productWords, word) && !slices.Contains(words, word) {
				words[i] = word
				corrected = true
				break
			}
		}
	}
	if !corrected {
		return ""
	}
	return strings.Join(words, " ")
}

// searchTokens splits a query into words, normalized by the same database
// function that built the products' own words.
func searchTokens(ctx context.Context, db Querier, query string) ([]string, error) {
	rows, err := db.Query(ctx, `SELECT search_normalize($1)`, query)
	if err != nil {
		return nil, fmt.Errorf("normalize search: %w", err)
	}
	normalized, err := pgx.CollectExactlyOneRow(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("normalize search: %w", err)
	}

	var tokens, meaningful []string
	for _, token := range strings.Fields(normalized) {
		if runes := []rune(token); len(runes) > maxTokenLength {
			token = string(runes[:maxTokenLength])
		}
		if slices.Contains(tokens, token) {
			continue
		}
		tokens = append(tokens, token)
		if !slices.Contains(fillerWords, token) {
			meaningful = append(meaningful, token)
		}
	}
	if len(meaningful) > 0 {
		tokens = meaningful
	}
	return tokens[:min(len(tokens), maxSearchTokens)], nil
}

// literalTerms finds the vocabulary words that equal, start with or contain
// each token. A lone digit has to match exactly, so "2" doesn't find "2077".
func literalTerms(ctx context.Context, db Querier, tokens []string) ([]term, error) {
	terms := make([]term, len(tokens))
	for i, token := range tokens {
		terms[i].token = token
	}
	rows, err := db.Query(ctx, `
		SELECT t.n - 1, v.word, v.score
		FROM unnest($1::text[]) WITH ORDINALITY AS t (token, n)
		CROSS JOIN LATERAL (
			SELECT word,
			       CASE WHEN word = t.token THEN $2::int
			            WHEN starts_with(word, t.token) THEN $3::int
			            ELSE $4::int END AS score
			FROM search_vocabulary
			WHERE word = t.token
			   OR (t.token !~ '^[0-9]$' AND starts_with(word, t.token))
			   OR (length(t.token) >= 3 AND strpos(word, t.token) > 0)
			ORDER BY score DESC, length(word), word
			LIMIT $5
		) v
		ORDER BY t.n, v.score DESC, length(v.word), v.word`,
		tokens, scoreExact, scorePrefix, scoreInside, maxTermWords)
	if err != nil {
		return nil, fmt.Errorf("query search words: %w", err)
	}
	var i int
	var word string
	var score int32
	_, err = pgx.ForEachRow(rows, []any{&i, &word, &score}, func() error {
		terms[i].words = append(terms[i].words, word)
		terms[i].scores = append(terms[i].scores, score)
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("read search words: %w", err)
	}
	return terms, nil
}

// typoTerm finds the vocabulary words closest to a misspelled token, keeping
// only the best distance. Short words allow one edit and words of six letters
// or more two; swapping two neighbouring letters counts as one. Words shorter
// than four letters or with digits are never corrected, because one edit away
// from "gta" or "2077" is a different game.
func typoTerm(ctx context.Context, db Querier, token string) (term, error) {
	t := term{token: token, typo: true}
	length := len([]rune(token))
	if length < 4 || strings.ContainsFunc(token, unicode.IsDigit) {
		return t, nil
	}
	maxEdits := 1
	if length >= 6 {
		maxEdits = 2
	}

	// Distances are doubled so that a match on the start of a longer word (the
	// visitor is still typing) ranks just below a whole word. Two edits must keep
	// the first letter, which people rarely get wrong. Below 2 is the token itself.
	rows, err := db.Query(ctx, `
		SELECT word FROM (
			SELECT word, rank() OVER (ORDER BY distance) AS place
			FROM (
				SELECT word, least(
					CASE WHEN word = ANY($2::text[]) THEN 2 END,
					CASE WHEN abs(length(word) - $3::int) <= $4::int
					     THEN 2 * levenshtein_less_equal(word, $1, $4::int) END,
					CASE WHEN $3::int >= 5 AND length(word) > $3::int
					     THEN 1 + 2 * least(
					         levenshtein_less_equal(left(word, $3::int), $1, 1),
					         levenshtein_less_equal(left(word, $3::int + 1), $1, 1)) END
				) AS distance
				FROM search_vocabulary
			) measured
			WHERE (distance IN (2, 3) OR (distance = 4 AND $4::int = 2 AND left(word, 1) = left($1, 1)))
			  -- The vocabulary keeps words of products that are gone or sold out.
			  AND EXISTS (SELECT 1 FROM products p WHERE p.search_words @> ARRAY[word] AND `+inStock+`)
		) ranked
		WHERE place = 1
		-- A dropped letter is likelier than an extra one: "huntr" is hunter before hunt.
		ORDER BY length(word) < $3::int, length(word), word
		LIMIT $5`,
		token, neighbourSwaps(token), length, maxEdits, maxTermWords)
	if err != nil {
		return t, fmt.Errorf("query similar words: %w", err)
	}
	if t.words, err = pgx.CollectRows(rows, pgx.RowTo[string]); err != nil {
		return t, fmt.Errorf("read similar words: %w", err)
	}
	for i := range t.words {
		t.scores = append(t.scores, int32(scoreTypo-min(i, 10)))
	}
	return t, nil
}

// neighbourSwaps returns token with each pair of neighbouring letters swapped.
func neighbourSwaps(token string) []string {
	runes := []rune(token)
	swaps := make([]string, 0, len(runes))
	for i := 1; i < len(runes); i++ {
		swapped := slices.Clone(runes)
		swapped[i-1], swapped[i] = swapped[i], swapped[i-1]
		swaps = append(swaps, string(swapped))
	}
	return swaps
}

// splitUnknown returns the terms' tokens, with those that matched nothing cut
// where letters meet digits, still without repeats and within maxSearchTokens.
func splitUnknown(terms []term) []string {
	var tokens []string
	add := func(token string) {
		if len(tokens) < maxSearchTokens && !slices.Contains(tokens, token) {
			tokens = append(tokens, token)
		}
	}
	for _, t := range terms {
		if len(t.words) > 0 {
			add(t.token)
			continue
		}
		start := 0
		runes := []rune(t.token)
		for i := 1; i < len(runes); i++ {
			if unicode.IsDigit(runes[i]) != unicode.IsDigit(runes[i-1]) {
				add(string(runes[start:i]))
				start = i
			}
		}
		add(string(runes[start:]))
	}
	return tokens
}

// where returns the SQL condition for products p that match, adding its values to args.
func (s *search) where(args *queryArgs) string {
	conditions := make([]string, len(s.terms))
	for i, t := range s.terms {
		conditions[i] = "p.search_words && " + args.add(t.words) + "::text[]"
	}
	return strings.Join(conditions, " AND ")
}

// score returns the SQL expression for how well product p matches: for each
// term its best word.
func (s *search) score(args *queryArgs) string {
	parts := make([]string, len(s.terms))
	for i, t := range s.terms {
		parts[i] = fmt.Sprintf(
			"(SELECT max(m.score) FROM unnest(%s::text[], %s::int[]) AS m (word, score) WHERE m.word = ANY(p.search_words))",
			args.add(t.words), args.add(t.scores))
	}
	return strings.Join(parts, " + ")
}

// correctionFor words the correction after the best match, so it stays the
// same whatever the sort order, page or filters.
func (s *search) correctionFor(ctx context.Context, db Querier) (string, error) {
	if !slices.ContainsFunc(s.terms, func(t term) bool { return t.typo }) {
		return "", nil
	}
	var args queryArgs
	rows, err := db.Query(ctx, `
		SELECT p.search_words FROM products p
		WHERE `+s.where(&args)+` AND `+inStock+`
		ORDER BY `+s.score(&args)+` DESC, p.id
		LIMIT 1`, args...)
	if err != nil {
		return "", fmt.Errorf("query corrected words: %w", err)
	}
	best, err := pgx.CollectRows(rows, pgx.RowTo[[]string])
	if err != nil {
		return "", fmt.Errorf("read corrected words: %w", err)
	}
	if len(best) == 0 {
		return "", nil
	}
	return s.correction(best[0]), nil
}

// inStock is the SQL condition that some offer of product p has an available key.
const inStock = `EXISTS (
	SELECT 1 FROM offers o JOIN keys k ON k.offer_id = o.id
	WHERE o.product_id = p.id AND k.status = 'available')`

// anyProduct reports whether the search finds a product in stock.
func anyProduct(ctx context.Context, db Querier, s *search) (bool, error) {
	var args queryArgs
	rows, err := db.Query(ctx, `SELECT EXISTS (SELECT 1 FROM products p WHERE `+s.where(&args)+` AND `+inStock+`)`, args...)
	if err != nil {
		return false, fmt.Errorf("check search: %w", err)
	}
	found, err := pgx.CollectExactlyOneRow(rows, pgx.RowTo[bool])
	if err != nil {
		return false, fmt.Errorf("check search: %w", err)
	}
	return found, nil
}

// queryArgs collects the values of a query built in pieces.
type queryArgs []any

// add stores a value and returns its placeholder.
func (a *queryArgs) add(value any) string {
	*a = append(*a, value)
	return fmt.Sprintf("$%d", len(*a))
}
