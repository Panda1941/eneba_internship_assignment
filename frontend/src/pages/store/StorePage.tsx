import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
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
import { currentSettings, EURO, loadSettings, useSettings, type Settings } from '../../settings/settingsStore'
import { formatMoney } from '../../utils/money'
import Pagination from './Pagination'
import StoreFilters from './StoreFilters'
import {
  clearFilters,
  filterNames,
  pageLink,
  priceCurrency,
  priceLimit,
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
const ALL_PRODUCTS = 'All products'

const sectionTitles: Record<string, string> = {
  'best-selling': 'Best sellers',
  discount: 'Deals',
  newest: 'New releases',
}

const facetOf: Record<FilterName, keyof Omit<Facets, 'price'>> = {
  type: 'types',
  platform: 'platforms',
  region: 'regions',
  genre: 'genres',
}

// What the list is, for the title and breadcrumb: the one platform or product
// type picked, or the shop section the sort order stands for.
// undefined while the list for a newly picked category is still loading.
function categoryLabel(params: URLSearchParams, facets: Facets): string | undefined {
  const picked = [
    ...params.getAll('platform').map((value) => facets.platforms.find((option) => option.value === value)?.label),
    ...params.getAll('type').map((value) => facets.types.find((option) => option.value === value)?.label),
  ]
  if (picked.length === 1) return picked[0]
  return (picked.length === 0 && sectionTitles[params.get('sort') ?? '']) || ALL_PRODUCTS
}

type Chip = { key: string; label: string; without: URLSearchParams }

function activeFilters(params: URLSearchParams, settings: Settings, facets?: Facets): Chip[] {
  const chips: Chip[] = filterNames.flatMap((name) =>
    [...new Set(params.getAll(name))].map((value) => {
      const options: FacetOption[] = facets?.[facetOf[name]] ?? []
      const label = options.find((option) => option.value === value)?.label ?? value
      return { key: `${name}:${value}`, label, without: toggleFilter(params, name, value) }
    }),
  )
  const { currency } = settings
  const min = priceLimit(params, 'minPrice', settings)
  const max = priceLimit(params, 'maxPrice', settings)
  const text = (cents: number | null) => (cents === null ? '' : String(cents / 100))
  if (min !== null) {
    chips.push({ key: 'min', label: `From ${formatMoney(min, currency.code)}`, without: setPrices(params, '', text(max), currency.code) })
  }
  if (max !== null) {
    chips.push({ key: 'max', label: `Up to ${formatMoney(max, currency.code)}`, without: setPrices(params, text(min), '', currency.code) })
  }
  return chips
}

// The catalog: every product in stock, narrowed by the search and filters in the URL.
function StorePage() {
  const [params, setParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const query = searchQuery(params)
  const settings = useSettings()
  const key = params.toString()
  const { state, retry } = useRequest(async (signal) => {
    // Limits typed in another currency need its rate first.
    if (priceCurrency(params) !== EURO.code) await loadSettings()
    return { key, result: await getStore(toApiParams(params, currentSettings().options.currencies), signal) }
  }, key)

  // The previous list stays, dimmed, until the next one arrives.
  const result = state.status === 'success' ? state.data.result : undefined
  const updating = state.status === 'success' && state.data.key !== key
  const chips = activeFilters(params, settings, result?.facets)

  const category = result ? categoryLabel(params, result.facets) : state.status === 'error' ? ALL_PRODUCTS : undefined
  const title = query ? `Results for “${query}”` : category
  useDocumentTitle(query ? `Search: ${query}` : (title ?? 'Store'))
  const options = sortOptions(query !== '')
  const sort = options.find((option) => option.value === params.get('sort'))?.value ?? (query ? 'relevance' : 'best-selling')

  // Filtering keeps the scroll position, so several boxes can be ticked in a row.
  // flushSync, or the router updates at low priority and a ticked box flickers back.
  const update = (next: URLSearchParams) => setParams(next, { preventScrollReset: true, flushSync: true })

  return (
    <main className={styles.page}>
      <nav aria-label="Breadcrumb">
        <ol className={styles.breadcrumb}>
          <li>
            <Link to="/" aria-label="Home">
              <Icon name="home" size={16} />
            </Link>
          </li>
          <li>
            <Link to="/store">Store</Link>
          </li>
          {(query || (title && title !== ALL_PRODUCTS)) && <li aria-current="page">{query ? 'Search' : title}</li>}
        </ol>
      </nav>
      <h1 className={styles.title}>{title ?? <Skeleton shape="text" width={240} height={28} />}</h1>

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
              settings={settings}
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

          <div className={styles.toolbar}>
            <p role="status">{result && <Summary result={result} />}</p>
            <label className={styles.sort}>
              <Icon name="sort" size={20} />
              <span className="visually-hidden">Sort by</span>
              <select value={sort} onChange={(event) => update(setSort(params, event.target.value))}>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <Icon name="chevron-down" size={14} />
            </label>
          </div>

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
      Results found: <strong>{result.total}</strong>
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
