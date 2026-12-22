import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { getSuggestions, MAX_QUERY_LENGTH, type Suggestions } from '../../api/store'
import { formatPrice } from '../../utils/money'
import Icon from '../ui/Icon'
import styles from './SearchBox.module.scss'

// Long enough to skip most requests while typing, short enough to feel instant.
const DEBOUNCE_MS = 120

const storeLink = (query: string) => `/store?${new URLSearchParams({ q: query })}`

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
  // The highlighted row: a product, then "See all results". -1 is the input itself.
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

  const products = found?.data.products ?? []
  const showPanel = open && query !== '' && found !== null
  const rowCount = products.length > 0 ? products.length + 1 : 0
  // Rows left over from the previous text stay visible but can't be picked with the keyboard.
  const canPick = upToDate && rowCount > 0
  const rowId = (index: number) => `${listId}-${index}`

  function close() {
    setOpen(false)
    setActive(-1)
  }

  function submit() {
    if (!query) return
    const product = showPanel ? products[active] : undefined
    close()
    inputRef.current?.blur()
    navigate(product ? `/products/${product.slug}` : storeLink(query))
  }

  return (
    <form
      ref={formRef}
      className={styles.search}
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

      {showPanel && (
        <div className={styles.panel}>
          {rowCount === 0 ? (
            <p className={styles.none} role="status">
              No products match “{found.query}”
            </p>
          ) : (
            <ul id={listId} role="listbox" aria-label="Suggestions">
              {products.map((product, index) => (
                <li key={product.id} id={rowId(index)} role="option" aria-selected={index === active}>
                  <Link
                    className={[styles.row, index === active && styles.active].filter(Boolean).join(' ')}
                    to={`/products/${product.slug}`}
                    tabIndex={-1}
                    onClick={close}
                  >
                    <img className={styles.cover} src={product.imageUrl} alt="" />
                    <span className={styles.text}>
                      <span className={styles.name}>{product.name}</span>
                      <span className={styles.meta}>
                        {product.platformLabel} · {product.regionLabel}
                      </span>
                    </span>
                    <strong className={styles.price}>{formatPrice(product.priceCents)}</strong>
                  </Link>
                </li>
              ))}
              <li id={rowId(products.length)} role="option" aria-selected={active === products.length}>
                <Link
                  className={[styles.row, styles.all, active === products.length && styles.active].filter(Boolean).join(' ')}
                  to={storeLink(found.query)}
                  tabIndex={-1}
                  onClick={close}
                >
                  See all results ({found.data.total})
                </Link>
              </li>
            </ul>
          )}
        </div>
      )}
    </form>
  )
}

export default SearchBox
