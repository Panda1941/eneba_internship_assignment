import { getOffers, type CartOffer } from '../api/offers'
import { useRequest } from '../hooks/useRequest'
import type { CartLine } from './cartStore'

export type LoadedCartLine = CartLine & {
  // Missing while loading, and when the offer is gone.
  offer?: CartOffer
  // The offer no longer exists.
  gone: boolean
  // How many can be bought now, which may be fewer than the cart asks for.
  available: number
}

// Loads the current price and stock behind the cart's lines, and totals what
// can be bought now. `cart` must not be empty.
export function useCartLines(cart: CartLine[]) {
  const ids = cart.map((line) => line.offerId)
  const { state, retry } = useRequest(
    async (signal) => ({ ids, offers: await getOffers(ids, signal) }),
    ids.join(','),
  )

  const loaded = state.status === 'success' ? state.data : null
  const lines = cart.map((line): LoadedCartLine => {
    const offer = loaded?.offers.find((candidate) => candidate.id === line.offerId)
    return {
      ...line,
      offer,
      // Asked for but not in the response. An id that wasn't asked for yet was
      // just added in another tab and is still loading.
      gone: !offer && loaded !== null && loaded.ids.includes(line.offerId),
      available: offer ? Math.min(line.quantity, offer.stock) : 0,
    }
  })

  return {
    lines,
    count: lines.reduce((sum, line) => sum + line.available, 0),
    totalCents: lines.reduce((sum, line) => sum + line.available * (line.offer?.priceCents ?? 0), 0),
    loading: lines.some((line) => !line.offer && !line.gone),
    failed: state.status === 'error',
    retry,
  }
}
