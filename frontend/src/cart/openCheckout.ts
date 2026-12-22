// The order this tab went to pay for. When it comes back paid, its offers leave
// the cart. Remembering the order means that opening an old order's page later
// can't empty a new cart. sessionStorage survives the visit to the payment page.
const STORAGE_KEY = 'checkout-order'

export function rememberCheckout(orderId: number) {
  try {
    sessionStorage.setItem(STORAGE_KEY, String(orderId))
  } catch {
    // Storage is blocked; the bought items then stay in the cart.
  }
}

// True once per order.
export function finishCheckout(orderId: number): boolean {
  try {
    if (sessionStorage.getItem(STORAGE_KEY) !== String(orderId)) return false
    sessionStorage.removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}
