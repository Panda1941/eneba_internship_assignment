import { MAX_QUERY_LENGTH } from '../../api/store'

// The store's whole state lives in its URL, so a filtered list can be shared,
// bookmarked and reached with the back button. Prices are in euros there and in
// cents in the API.

const MAX_PRICE_CENTS = 100_000_000
const MAX_FILTER_VALUES = 30

export const filterNames = ['type', 'platform', 'region', 'genre'] as const
export type FilterName = (typeof filterNames)[number]

export type PriceName = 'minPrice' | 'maxPrice'

const sortLabels = {
  relevance: 'Best match',
  'best-selling': 'Best selling',
  discount: 'Biggest discount',
  newest: 'Newest',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
}

// "Best match" needs something to match.
export function sortOptions(searching: boolean) {
  return Object.entries(sortLabels)
    .map(([value, label]) => ({ value, label }))
    .filter((option) => searching || option.value !== 'relevance')
}

// Reads a price typed as "12", "12.5" or "12,50". null when it isn't one.
export function parsePrice(text: string | null): number | null {
  const value = text?.trim().replace(',', '.') ?? ''
  if (!/^\d+(\.\d{0,2})?$/.test(value)) return null
  return Math.min(Math.round(Number(value) * 100), MAX_PRICE_CENTS)
}

export function searchQuery(params: URLSearchParams): string {
  return (params.get('q') ?? '').replaceAll('\0', '').trim().slice(0, MAX_QUERY_LENGTH)
}

// The API request for a store URL. Values the API would refuse (from a link
// edited by hand) are left out.
export function toApiParams(params: URLSearchParams): URLSearchParams {
  const api = new URLSearchParams()
  const query = searchQuery(params)
  if (query) api.set('q', query)
  for (const name of filterNames) {
    const values = new Set(params.getAll(name).filter((value) => !value.includes('\0')))
    for (const value of [...values].slice(0, MAX_FILTER_VALUES)) api.append(name, value)
  }
  for (const name of ['minPrice', 'maxPrice'] as const) {
    const cents = parsePrice(params.get(name))
    if (cents !== null) api.set(name, String(cents))
  }
  const sort = params.get('sort')
  if (sort && sortOptions(query !== '').some((option) => option.value === sort)) api.set('sort', sort)
  const page = params.get('page')
  if (page && /^[1-9]\d{0,5}$/.test(page)) api.set('page', page)
  return api
}

// Any change to the list itself starts again from its first page.
function changed(params: URLSearchParams, change: (next: URLSearchParams) => void): URLSearchParams {
  const next = new URLSearchParams(params)
  change(next)
  next.delete('page')
  return next
}

export function toggleFilter(params: URLSearchParams, name: FilterName, value: string): URLSearchParams {
  return changed(params, (next) => {
    if (next.has(name, value)) next.delete(name, value)
    else next.append(name, value)
  })
}

export function setPrices(params: URLSearchParams, min: string, max: string): URLSearchParams {
  let low = parsePrice(min)
  let high = parsePrice(max)
  if (low !== null && high !== null && low > high) [low, high] = [high, low]
  return changed(params, (next) => {
    for (const [name, cents] of [['minPrice', low], ['maxPrice', high]] as const) {
      if (cents === null) next.delete(name)
      else next.set(name, String(cents / 100))
    }
  })
}

export function setSort(params: URLSearchParams, sort: string): URLSearchParams {
  return changed(params, (next) => next.set('sort', sort))
}

export function clearFilters(params: URLSearchParams): URLSearchParams {
  return changed(params, (next) => {
    for (const name of [...filterNames, 'minPrice', 'maxPrice']) next.delete(name)
  })
}

export function pageLink(params: URLSearchParams, page: number): string {
  const next = new URLSearchParams(params)
  if (page === 1) next.delete('page')
  else next.set('page', String(page))
  return `?${next}`
}
