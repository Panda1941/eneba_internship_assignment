import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { getStore, type FacetOption, type Facets, type StoreResult } from '../../api/store'
import ProductCard from '../../components/product/ProductCard'
import ProductCardPlaceholder from '../../components/product/ProductCardPlaceholder'
import ProductRail from '../../components/product/ProductRail'
import BlockError from '../../components/ui/BlockError'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import Skeleton from '../../components/ui/Skeleton'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useRequest } from '../../hooks/useRequest'
import { formatPrice } from '../../utils/money'
import Pagination from './Pagination'
import StoreFilters from './StoreFilters'
import {
  clearFilters,
  filterNames,
  pageLink,
  parsePrice,
  searchQuery,
  setPrices,
  setSort,
  sortOptions,
  toApiParams,
  toggleFilter,
  type FilterName,
} from './storeParams'
import styles from './StorePage.module.scss'

const PLACEHOLDER_COUNT = 12

const facetOf: Record<FilterName, keyof Omit<Facets, 'price'>> = {
  type: 'types',
  platform: 'platforms',
  region: 'regions',
  genre: 'genres',
}

type Chip = { key: string; label: string; without: URLSearchParams }

function activeFilters(params: URLSearchParams, facets?: Facets): Chip[] {
  const chips: Chip[] = filterNames.flatMap((name) =>
    [...new Set(params.getAll(name))].map((value) => {
      const options: FacetOption[] = facets?.[facetOf[name]] ?? []
      const label = options.find((option) => option.value === value)?.label ?? value
      return { key: `${name}:${value}`, label, without: toggleFilter(params, name, value) }
    }),
  )
  const min = parsePrice(params.get('minPrice'))
  const max = parsePrice(params.get('maxPrice'))
  if (min !== null) {
    chips.push({ key: 'min', label: `From ${formatPrice(min)}`, without: setPrices(params, '', params.get('maxPrice') ?? '') })
  }
  if (max !== null) {
    chips.push({ key: 'max', label: `Up to ${formatPrice(max)}`, without: setPrices(params, params.get('minPrice') ?? '', '') })
  }
  return chips
}

// The catalog: every product in stock, narrowed by the search and filters in the URL.
function StorePage() {
  const [params, setParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const query = searchQuery(params)
  const request = toApiParams(params)
  const key = request.toString()
  const { state, retry } = useRequest(
    async (signal) => ({ key, result: await getStore(request, signal) }),
    key,
  )
  useDocumentTitle(query ? `Search: ${query}` : 'Store')

  // The previous list stays, dimmed, until the next one arrives.
  const result = state.status === 'success' ? state.data.result : undefined
  const updating = state.status === 'success' && state.data.key !== key
  const chips = activeFilters(params, result?.facets)

  // Filtering keeps the scroll position, so several boxes can be ticked in a row.
  // flushSync, or the router updates at low priority and a ticked box flickers back.
  const update = (next: URLSearchParams) => setParams(next, { preventScrollReset: true, flushSync: true })

  return (
    <main className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>{query ? `Results for “${query}”` : 'All products'}</h1>
          <p className={styles.summary} role="status">
            {result && <Summary result={result} />}
          </p>
        </div>
        <label className={styles.sort}>
          Sort by
          <select
            value={request.get('sort') ?? (query ? 'relevance' : 'best-selling')}
            onChange={(event) => update(setSort(params, event.target.value))}
          >
            {sortOptions(query !== '').map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={styles.columns}>
        <Button
          variant="outline"
          className={styles.filtersToggle}
          aria-expanded={filtersOpen}
          aria-controls="store-filters"
          onClick={() => setFiltersOpen(!filtersOpen)}
        >
          {filtersOpen ? 'Hide filters' : `Filters${chips.length > 0 ? ` (${chips.length})` : ''}`}
        </Button>
        <aside
          id="store-filters"
          className={[styles.filters, filtersOpen && styles.open].filter(Boolean).join(' ')}
          aria-label="Filters"
        >
          {result && (
            <StoreFilters
              facets={result.facets}
              params={params}
              onToggle={(name, value) => update(toggleFilter(params, name, value))}
              onChange={update}
            />
          )}
          {state.status === 'loading' &&
            Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => <Skeleton key={index} shape="text" width="80%" />)}
        </aside>

        <section className={styles.results} aria-label="Products" aria-busy={state.status === 'loading' || updating}>
          {chips.length > 0 && (
            <ul className={styles.chips} aria-label="Active filters">
              {chips.map((chip) => (
                <li key={chip.key}>
                  <button type="button" className={styles.chip} onClick={() => update(chip.without)}>
                    <span className="visually-hidden">Remove filter </span>
                    {chip.label}
                    <Icon name="close" size={12} />
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className={styles.clear} onClick={() => update(clearFilters(params))}>
                  Clear all
                </button>
              </li>
            </ul>
          )}

          {state.status === 'loading' && (
            <ul className={styles.grid}>
              {Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => (
                <li key={index}>
                  <ProductCardPlaceholder />
                </li>
              ))}
            </ul>
          )}
          {state.status === 'error' && <BlockError message="Couldn't load products." onRetry={retry} />}
          {result && result.products.length > 0 && (
            <>
              <ul className={[styles.grid, updating && styles.updating].filter(Boolean).join(' ')}>
                {result.products.map((product) => (
                  <li key={product.id}>
                    <ProductCard product={product} />
                  </li>
                ))}
              </ul>
              <Pagination page={result.page} pageCount={result.pageCount} linkTo={(page) => pageLink(params, page)} />
            </>
          )}
          {result?.products.length === 0 && (
            <div className={styles.empty}>
              <h2>No products found</h2>
              <p>
                {chips.length > 0
                  ? 'Nothing matches all of these filters. Remove one to see more.'
                  : 'We may not sell it, or it is out of stock. Check the spelling or try fewer words.'}
              </p>
              {chips.length > 0 && <Button onClick={() => update(clearFilters(params))}>Clear filters</Button>}
            </div>
          )}
        </section>
      </div>

      {result?.products.length === 0 && (
        <div className={styles.fallback}>
          <ProductRail title="Best sellers" source="/api/home/best-sellers" />
        </div>
      )}
    </main>
  )
}

function Summary({ result }: { result: StoreResult }) {
  return (
    <>
      {result.total} {result.total === 1 ? 'product' : 'products'}
      {result.correctedQuery && (
        <>
          {' '}
          for <strong>{result.correctedQuery}</strong>
        </>
      )}
    </>
  )
}

export default StorePage
