import { getJson } from './client'
import type { Offer, ProductSummary } from './products'

export type CartOffer = Offer & {
  product: ProductSummary
  // The cheapest other seller with stock that wasn't asked for too.
  alternative: { id: number; sellerName: string; priceCents: number } | null
}

// Current price and stock of the given offers. Sold-out offers come back with
// stock 0; ids that no longer exist are missing from the result.
export async function getOffers(ids: number[], signal?: AbortSignal): Promise<CartOffer[]> {
  return (await getJson<{ offers: CartOffer[] }>(`/api/offers?ids=${ids.join(',')}`, signal)).offers
}
