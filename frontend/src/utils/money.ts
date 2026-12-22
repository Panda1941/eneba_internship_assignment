// The API's prices are integer euro cents. Components show them with
// useFormatPrice (settingsStore.ts), in the visitor's currency.
const formats = new Map<string, Intl.NumberFormat>()

// Formats an amount that is already in the given currency.
export function formatMoney(cents: number, currency: string): string {
  let format = formats.get(currency)
  if (!format) {
    format = new Intl.NumberFormat('en-IE', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
    formats.set(currency, format)
  }
  return format.format(cents / 100)
}

export function convertCents(euroCents: number, rate: number): number {
  return Math.round(euroCents * rate)
}

// The whole-percent discount of `price` against `reference`, rounded down
// but at least 1, or null when there is no reference or the price is not below it.
export function discountPercent(priceCents: number, referenceCents: number | null): number | null {
  if (referenceCents === null || priceCents >= referenceCents) return null
  return Math.max(1, Math.floor(((referenceCents - priceCents) * 100) / referenceCents))
}
