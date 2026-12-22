import type { Order } from '../api/orders'
import { removeFromCart } from './cartStore'

// The last order this browser went to pay for. Once it is paid, its offers leave
// the cart. Remembering the order means that opening an old order's page later
// can't empty a new cart.
const STORAGE_KEY = 'checkout-order'

export function rememberCheckout(orderId: number) {
  try {
    localStorage.setItem(STORAGE_KEY, String(orderId))
  } catch {
    // Storage is blocked; the bought items then stay in the cart.
  }
}

export function openCheckout(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

// Call with the order's current state. A paid order empties the cart of what
// was bought, once; a cancelled one is only forgotten.
export function settleCheckout(order: Order) {
  if (order.status === 'pending' || openCheckout() !== String(order.id)) return
  forgetCheckout()
  if (order.status === 'paid') removeFromCart(...order.items.map((item) => item.offerId))
}

export function forgetCheckout() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage is blocked, so nothing was remembered.
  }
}
