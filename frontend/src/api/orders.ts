import { getJson, postJson } from './client'
import type { ProductDetail } from './products'

export type OrderItem = {
  id: number
  offerId: number
  priceCents: number
  sellerName: string
  // Only in a single paid order, never in the list.
  key: string | null
  product: {
    slug: string
    name: string
    imageUrl: string
    platformLabel: string
    activation: ProductDetail['activation']
  }
}

export type Order = {
  id: number
  status: 'pending' | 'paid' | 'cancelled'
  totalCents: number
  createdAt: string
  paidAt: string | null
  // When a pending order's reservation runs out.
  expiresAt: string
  // Where a pending order can be paid.
  paymentUrl: string | null
  // One per key: two copies of a game are two items.
  items: OrderItem[]
}

export async function getOrders(token: string, signal?: AbortSignal): Promise<Order[]> {
  return (await getJson<{ orders: Order[] }>('/api/orders', signal, token)).orders
}

// Returns the order after checking with the payment provider whether a pending
// one has been paid.
export async function confirmOrder(id: string, token: string): Promise<Order> {
  return (await postJson<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}/confirm`, undefined, token)).order
}

// Puts a pending order's keys back on sale. The order comes back as paid
// instead if the payment had already gone through.
export async function cancelOrder(id: string, token: string): Promise<Order> {
  return (await postJson<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}/cancel`, undefined, token)).order
}
