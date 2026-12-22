import { useCallback, useSyncExternalStore } from 'react'
import { getSettings, type Country, type Currency, type SettingsOptions } from '../api/settings'
import { convertCents, formatMoney } from '../utils/money'

// The visitor's country and display currency. The choice is kept in
// localStorage; the options and exchange rates come from the API.
const STORAGE_KEY = 'settings'

type Choice = { country?: string; currency?: string }

export type Settings = {
  options: SettingsOptions
  // The last attempt to load the options failed.
  failed: boolean
  // Unknown until the options have loaded.
  country?: Country
  currency: Currency
}

// Prices are stored and charged in euros, so this works without the API.
export const EURO: Currency = { code: 'EUR', name: 'Euro', rate: 1 }

const listeners = new Set<() => void>()
let choice = read()
let options: SettingsOptions = { countries: [], currencies: [EURO], ratesDate: '' }
let failed = false
let settings = resolve()
let loading: Promise<void> | null = null

function read(): Choice {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Choice | null
    return { country: value?.country, currency: value?.currency }
  } catch {
    return {}
  }
}

function resolve(): Settings {
  return {
    options,
    failed,
    country: options.countries.find((country) => country.code === choice.country) ?? options.countries[0],
    currency: options.currencies.find((currency) => currency.code === choice.currency) ?? EURO,
  }
}

function refresh() {
  settings = resolve()
  listeners.forEach((listener) => listener())
}

window.addEventListener('storage', (event) => {
  // A null key means another tab cleared the whole storage.
  if (event.key !== STORAGE_KEY && event.key !== null) return
  choice = read()
  refresh()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Loads the options once. After a failure the next call tries again.
export function loadSettings(): Promise<void> {
  loading ??= getSettings().then(
    (loaded) => {
      options = loaded
      failed = false
      refresh()
    },
    (error: unknown) => {
      loading = null
      failed = true
      refresh()
      throw error
    },
  )
  return loading
}

export function saveSettings(country: string, currency: string) {
  choice = { country, currency }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(choice))
  } catch {
    // Storage can be blocked by the browser; the choice then lasts until reload.
  }
  refresh()
}

export function currentSettings(): Settings {
  return settings
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, currentSettings)
}

// Formats a price in euro cents in the visitor's currency.
export function useFormatPrice(): (euroCents: number) => string {
  const { currency } = useSettings()
  return useCallback((euroCents) => formatMoney(convertCents(euroCents, currency.rate), currency.code), [currency])
}

// Whether a key of this region works in the visitor's country. null while unknown.
export function useActivates(region: string): boolean | null {
  const { country } = useSettings()
  return country ? country.regions.includes(region) : null
}
