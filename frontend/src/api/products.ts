import { getJson } from './client'

export type ProductSummary = {
  id: number
  slug: string
  name: string
  imageUrl: string
  platform: string
  platformLabel: string
  region: string
  regionLabel: string
  type: string
  priceCents: number
  msrpCents: number | null
}

export type Offer = {
  id: number
  seller: { id: number; name: string; rating: number }
  priceCents: number
  stock: number
}

export type Screenshot = {
  imageUrl: string
  thumbUrl: string
}

export type ProductDetail = Omit<ProductSummary, 'priceCents'> & {
  typeLabel: string
  description: string
  releaseDate: string | null
  developer: string
  publisher: string
  genres: string[]
  screenshots: Screenshot[]
  activation: { regionNote: string; steps: string[]; notice?: string }
  // In stock only, cheapest first. Empty when the product is sold out.
  offers: Offer[]
}

export async function getProducts(source: string, signal?: AbortSignal): Promise<ProductSummary[]> {
  return (await getJson<{ products: ProductSummary[] }>(source, signal)).products
}

export async function getProduct(slug: string, signal?: AbortSignal): Promise<ProductDetail> {
  return (await getJson<{ product: ProductDetail }>(`/api/products/${encodeURIComponent(slug)}`, signal)).product
}
