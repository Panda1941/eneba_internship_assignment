// All prices are integer euro cents.
const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })

export function formatPrice(cents: number): string {
  return euro.format(cents / 100)
}

// The whole-percent discount of `price` against `reference`, rounded down
// but at least 1, or null when there is no reference or the price is not below it.
export function discountPercent(priceCents: number, referenceCents: number | null): number | null {
  if (referenceCents === null || priceCents >= referenceCents) return null
  return Math.max(1, Math.floor(((referenceCents - priceCents) * 100) / referenceCents))
}
