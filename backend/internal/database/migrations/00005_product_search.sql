-- +goose Up

-- Search works on whole words. Each product stores the words it can be found by,
-- and search_vocabulary lists every distinct one. A query word is first matched
-- (and typo-corrected) against the small vocabulary, then the matching words find
-- products through an array index. See internal/catalog/search.go.
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;

-- Lower case, no accents or apostrophes, everything else that isn't a letter or
-- digit becomes one space: "Baldur's Gate 3" and "baldurs-gate 3" come out equal.
CREATE FUNCTION search_normalize(value text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    RETURN btrim(regexp_replace(
        translate(lower(value),
            'áàâäãåąćčçéèêëęėíìîïįłñńóòôöõøśšúùûüųūýźżž''’‘`´',
            'aaaaaaaccceeeeeeiiiiilnnoooooossuuuuuuyzzz'),
        '[^[:alnum:]]+', ' ', 'g'));

-- For "Grand Theft Auto V Steam Key EUROPE": every word of the name, V also as 5,
-- neighbours joined (grandtheft), initials (gtav, gta5), and other names for the platform.
-- +goose StatementBegin
CREATE FUNCTION product_search_words(name text, platform text, type text) RETURNS text[]
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
BEGIN ATOMIC
    WITH title AS (
        SELECT word, n,
               CASE word
                   WHEN 'ii' THEN '2' WHEN 'iii' THEN '3' WHEN 'iv' THEN '4'
                   WHEN 'v' THEN '5' WHEN 'vi' THEN '6' WHEN 'vii' THEN '7'
                   WHEN 'viii' THEN '8' WHEN 'ix' THEN '9' ELSE word
               END AS arabic
        FROM unnest(string_to_array(search_normalize(regexp_replace(name,
            '\s(Steam|Epic Games|GOG\.com|EA App|Ubisoft Connect|Xbox Live|PSN|Nintendo eShop) Key(\s.*)?$', '')), ' '))
            WITH ORDINALITY AS t (word, n)
    ),
    words AS (
        SELECT unnest(string_to_array(search_normalize(name), ' ')) AS word
        UNION SELECT arabic FROM title
        UNION SELECT word || lead(word) OVER (ORDER BY n) FROM title
        UNION SELECT arabic || lead(arabic) OVER (ORDER BY n) FROM title
        UNION SELECT string_agg(CASE WHEN arabic ~ '^[0-9]+$' THEN word ELSE left(word, 1) END, '' ORDER BY n)
              FROM title HAVING count(*) > 1
        UNION SELECT string_agg(CASE WHEN arabic ~ '^[0-9]+$' THEN arabic ELSE left(word, 1) END, '' ORDER BY n)
              FROM title HAVING count(*) > 1
        UNION SELECT unnest(CASE platform
                  WHEN 'psn' THEN ARRAY['playstation', 'ps4', 'ps5']
                  WHEN 'nintendo' THEN ARRAY['nintendo', 'switch']
                  WHEN 'steam' THEN ARRAY['steam', 'pc']
                  WHEN 'epic' THEN ARRAY['epic', 'pc']
                  WHEN 'gog' THEN ARRAY['gog', 'pc']
                  WHEN 'ea_app' THEN ARRAY['ea', 'origin', 'pc']
                  WHEN 'ubisoft' THEN ARRAY['ubisoft', 'uplay', 'pc']
                  ELSE ARRAY[platform]
              END)
        UNION SELECT 'dlc' WHERE type = 'dlc'
    )
    -- levenshtein() fails above 255 bytes, so absurdly long words stay out.
    SELECT coalesce(array_agg(word ORDER BY word), '{}')
    FROM words
    WHERE word <> '' AND length(word) <= 60;
END;
-- +goose StatementEnd

ALTER TABLE products ADD COLUMN search_words text[] NOT NULL
    GENERATED ALWAYS AS (product_search_words(name, platform, type)) STORED;
CREATE INDEX products_search_words_idx ON products USING gin (search_words);

-- Words are only ever added. One left behind by a deleted product matches nothing.
CREATE TABLE search_vocabulary (
    word text PRIMARY KEY
);
INSERT INTO search_vocabulary SELECT DISTINCT unnest(search_words) FROM products;

-- +goose StatementBegin
CREATE FUNCTION add_search_vocabulary() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO search_vocabulary SELECT unnest(NEW.search_words) ON CONFLICT DO NOTHING;
    RETURN NULL;
END;
$$;
-- +goose StatementEnd

CREATE TRIGGER products_search_vocabulary
    AFTER INSERT OR UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION add_search_vocabulary();

-- Replaced by the word index.
DROP INDEX products_name_trgm_idx;

-- +goose Down
CREATE INDEX products_name_trgm_idx ON products USING gin (name gin_trgm_ops);
DROP TRIGGER products_search_vocabulary ON products;
DROP FUNCTION add_search_vocabulary();
DROP TABLE search_vocabulary;
ALTER TABLE products DROP COLUMN search_words;
DROP FUNCTION product_search_words(text, text, text);
DROP FUNCTION search_normalize(text);
DROP EXTENSION fuzzystrmatch;
