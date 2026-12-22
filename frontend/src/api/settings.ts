import { getJson } from './client'

export type Country = {
  code: string
  name: string
  // Product regions whose keys activate here.
  regions: string[]
}

export type Currency = {
  code: string
  name: string
  // How much of this currency one euro buys.
  rate: number
}

export type SettingsOptions = {
  countries: Country[]
  currencies: Currency[]
  ratesDate: string
}

export function getSettings(): Promise<SettingsOptions> {
  return getJson<SettingsOptions>('/api/settings')
}
