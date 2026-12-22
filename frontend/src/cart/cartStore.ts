import { useSyncExternalStore } from 'react'

// The cart lives in localStorage, so guests can fill it before signing in. It
// holds only offer ids and quantities: names, prices and stock always come
// fresh from the API, and checkout checks them again on the server.
export type CartLine = {
  offerId: number
  quantity: number
}

const STORAGE_KEY = 'cart'
// GET /api/offers accepts at most this many ids.
const MAX_LINES = 100

const listeners = new Set<() => void>()
let lines = read()

function read(): CartLine[] {
  try {
    return parse(localStorage.getItem(STORAGE_KEY))
  } catch {
    // Storage can be blocked by the browser; the cart then lasts until reload.
    return []
  }
}

// Stored data may be from an older version or edited by hand, so invalid
// lines are dropped instead of trusted.
function parse(raw: string | null): CartLine[] {
  let value: unknown
  try {
    value = JSON.parse(raw ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(value)) return []
  const byOffer = new Map<number, CartLine>()
  for (const item of value as Partial<CartLine>[]) {
    const offerId = Number(item?.offerId)
    const quantity = Number(item?.quantity)
    if (Number.isSafeInteger(offerId) && offerId > 0 && Number.isSafeInteger(quantity) && quantity > 0) {
      byOffer.set(offerId, { offerId, quantity })
    }
  }
  return [...byOffer.values()].slice(0, MAX_LINES)
}

function update(next: CartLine[]) {
  lines = next.slice(0, MAX_LINES)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
  } catch {
    // See read().
  }
  listeners.forEach((listener) => listener())
}

function onStorage(event: StorageEvent) {
  // A null key means another tab cleared the whole storage.
  if (event.key !== STORAGE_KEY && event.key !== null) return
  lines = read()
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Always on, not only while subscribed: a page without a subscriber would miss
// another tab's change and keep the old value.
window.addEventListener('storage', onStorage)

export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, () => lines)
}

export function cartCount(cart: CartLine[]): number {
  return cart.reduce((sum, line) => sum + line.quantity, 0)
}

// Adds one copy, unless the offer is already in the cart. Quantity is changed
// on the cart page, so a double click never buys two keys.
export function addToCart(offerId: number) {
  if (lines.some((line) => line.offerId === offerId)) return
  update([...lines, { offerId, quantity: 1 }])
}

export function setCartQuantity(offerId: number, quantity: number) {
  update(lines.map((line) => (line.offerId === offerId ? { offerId, quantity } : line)))
}

// Same game and quantity from another seller, in the same place in the cart.
export function switchOffer(from: number, to: number) {
  if (lines.some((line) => line.offerId === to)) return removeFromCart(from)
  update(lines.map((line) => (line.offerId === from ? { ...line, offerId: to } : line)))
}

export function removeFromCart(...offerIds: number[]) {
  update(lines.filter((line) => !offerIds.includes(line.offerId)))
}
