import { deleteJson, getJson, putJson } from './client'
import type { ProductSummary } from './products'

export type WishlistStatus = {
  // How many users have the product on their wishlist.
  count: number
  // Whether the signed-in user is one of them.
  wishlisted: boolean
}

// Sold-out products stay on the list, without a price.
export type WishlistProduct = Omit<ProductSummary, 'priceCents'> & { priceCents: number | null }

const statusPath = (slug: string) => `/api/products/${encodeURIComponent(slug)}/wishlist`

export async function getWishlist(token: string, signal?: AbortSignal): Promise<WishlistProduct[]> {
  return (await getJson<{ products: WishlistProduct[] }>('/api/wishlist', signal, token)).products
}

// Guests, with an empty token, get the count too.
export function getWishlistStatus(slug: string, token: string, signal?: AbortSignal): Promise<WishlistStatus> {
  return getJson(statusPath(slug), signal, token)
}

export function setWishlisted(slug: string, wishlisted: boolean, token: string): Promise<WishlistStatus> {
  return wishlisted ? putJson(statusPath(slug), token) : deleteJson(statusPath(slug), token)
}
