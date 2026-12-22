import { getJson } from './client'
import type { ProductSummary } from './products'

// The longest search the API accepts.
export const MAX_QUERY_LENGTH = 100

export type FacetOption = {
  value: string
  label: string
  // How many products choosing this option would show.
  count: number
}

export type Facets = {
  types: FacetOption[]
  platforms: FacetOption[]
  regions: FacetOption[]
  genres: FacetOption[]
  price: { minCents: number; maxCents: number } | null
}

export type StoreResult = {
  products: ProductSummary[]
  total: number
  page: number
  pageCount: number
  sort: string
  // What was searched for instead, when a typo was fixed.
  correctedQuery?: string
  facets: Facets
}

export type Suggestions = {
  // Searches to pick from.
  queries: string[]
  products: ProductSummary[]
  total: number
}

export function getStore(params: URLSearchParams, signal?: AbortSignal): Promise<StoreResult> {
  return getJson<StoreResult>(`/api/products?${params}`, signal)
}

export function getSuggestions(query: string, signal?: AbortSignal): Promise<Suggestions> {
  return getJson<Suggestions>(`/api/search/suggestions?${new URLSearchParams({ q: query })}`, signal)
}
