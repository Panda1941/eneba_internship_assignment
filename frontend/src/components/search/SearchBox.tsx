import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { getSuggestions, MAX_QUERY_LENGTH, type Suggestions } from '../../api/store'
import type { ProductSummary } from '../../api/products'
import { useFormatPrice } from '../../settings/settingsStore'
import RegionLabel from '../product/RegionLabel'
import Icon from '../ui/Icon'
import styles from './SearchBox.module.scss'

// Long enough to skip most requests while typing, short enough to feel instant.
const DEBOUNCE_MS = 120

const storeLink = (query: string) => `/store?${new URLSearchParams({ q: query })}`

type Row =
  | { kind: 'query'; to: string; text: string }
  | { kind: 'product'; to: string; product: ProductSummary }
  | { kind: 'all'; to: string; total: number }

// The panel from top to bottom: searches, products, then every result.
function toRows(query: string, { queries, products, total }: Suggestions): Row[] {
  if (products.length === 0) return []
  return [
    // What is already typed is the "all results" row.
    ...queries
      .filter((text) => text !== query.toLowerCase())
      .map((text): Row => ({ kind: 'query', to: storeLink(text), text })),
    ...products.map((product): Row => ({ kind: 'product', to: `/products/${product.slug}`, product })),
    { kind: 'all', to: storeLink(query), total },
  ]
}

function ProductRow({ product }: { product: ProductSummary }) {
  const formatPrice = useFormatPrice()
  const discounted = product.msrpCents !== null && product.priceCents < product.msrpCents

  return (
    <>
      <img className={styles.cover} src={product.imageUrl} alt="" />
      <span className={styles.text}>
        <span className={styles.platform}>{product.platformLabel}</span>
        <span className={styles.name}>{product.name}</span>
        <RegionLabel region={product.region} label={product.regionLabel} />
      </span>
      <span className={styles.price}>
        <span className={styles.from}>
          From {discounted && product.msrpCents !== null && <s>{formatPrice(product.msrpCents)}</s>}
        </span>
        <strong>{formatPrice(product.priceCents)}</strong>
      </span>
    </>
  )
}

// The header search. Suggestions appear while typing; Enter opens the store
// with every result, or the suggestion picked with the arrow keys.
function SearchBox() {
  const location = useLocation()
  const urlQuery = location.pathname === '/store' ? (new URLSearchParams(location.search).get('q') ?? '') : ''
  // Remounting on a new search keeps the box in step with the URL (back button, links).
  return <SearchForm key={urlQuery} initial={urlQuery} />
}

function SearchForm({ initial }: { initial: string }) {
  const navigate = useNavigate()
  const listId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(initial)
  const [open, setOpen] = useState(false)
  // The highlighted row. -1 is the input itself.
  const [active, setActive] = useState(-1)
  const [found, setFound] = useState<{ query: string; data: Suggestions } | null>(null)
  const query = text.trim()
  const upToDate = found?.query === query

  useEffect(() => {
    if (!open || !query || upToDate) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      getSuggestions(query, controller.signal).then(
        (data) => {
          if (controller.signal.aborted) return
          setFound({ query, data })
          setActive(-1)
        },
        // Suggestions are a shortcut: without them, Enter still searches.
        () => {
          if (!controller.signal.aborted) setFound(null)
        },
      )
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, query, upToDate])

  const rows = found ? toRows(found.query, found.data) : []
  const showPanel = open && query !== '' && found !== null
  const rowCount = rows.length
  // Rows left over from the previous text stay visible but can't be picked with the keyboard.
  const canPick = upToDate && rowCount > 0
  const rowId = (index: number) => `${listId}-${index}`

  function close() {
    setOpen(false)
    setActive(-1)
  }

  function submit() {
    if (!query) return
    const row = showPanel ? rows[active] : undefined
    close()
    inputRef.current?.blur()
    navigate(row?.to ?? storeLink(query))
  }

  return (
    <>
      {/* Dims the page. Pressing it takes focus off the box, which closes the panel. */}
      {showPanel && <div className={styles.backdrop} aria-hidden="true" />}
      <form
        ref={formRef}
        className={[styles.search, showPanel && styles.open].filter(Boolean).join(' ')}
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
        onBlur={(event) => {
          if (!formRef.current?.contains(event.relatedTarget)) close()
        }}
      >
        <button type="submit" className={styles.submit} aria-label="Search">
          <Icon name="search" />
        </button>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Search for products"
          aria-autocomplete="list"
          aria-expanded={showPanel && rowCount > 0}
          aria-controls={listId}
          aria-activedescendant={showPanel && active >= 0 ? rowId(active) : undefined}
          placeholder="Search for games, top-ups and more"
          autoComplete="off"
          maxLength={MAX_QUERY_LENGTH}
          value={text}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setText(event.target.value)
            setActive(-1)
            setOpen(true)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && showPanel) {
              // Escape would also empty a search input; the first press only closes the list.
              event.preventDefault()
              close()
            } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && canPick) {
              event.preventDefault()
              setOpen(true)
              const step = event.key === 'ArrowDown' ? 1 : -1
              // One extra stop for the input itself, so the arrows wrap around through it.
              setActive((current) => ((current + 1 + step + rowCount + 1) % (rowCount + 1)) - 1)
            }
          }}
        />

        {text !== '' && (
          <button
            type="button"
            className={styles.clear}
            aria-label="Clear search"
            onClick={() => {
              setText('')
              setActive(-1)
              inputRef.current?.focus()
            }}
          >
            <Icon name="close" size={20} />
          </button>
        )}

        {showPanel && (
          <div className={styles.panel}>
            {rowCount === 0 ? (
              <p className={styles.none} role="status">
                No products match “{found.query}”
              </p>
            ) : (
              <ul id={listId} role="listbox" aria-label="Suggestions">
                {rows.map((row, index) => (
                  <li
                    key={row.to}
                    id={rowId(index)}
                    className={row.kind === 'all' ? styles.footer : undefined}
                    role="option"
                    aria-selected={index === active}
                  >
                    <Link
                      className={[styles.row, styles[row.kind], index === active && styles.active].filter(Boolean).join(' ')}
                      to={row.to}
                      tabIndex={-1}
                      onClick={close}
                    >
                      {row.kind === 'query' && (
                        <>
                          <Icon name="search" size={18} />
                          {row.text}
                        </>
                      )}
                      {row.kind === 'product' && <ProductRow product={row.product} />}
                      {row.kind === 'all' && `See all results (${row.total})`}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </form>
    </>
  )
}

export default SearchBox
