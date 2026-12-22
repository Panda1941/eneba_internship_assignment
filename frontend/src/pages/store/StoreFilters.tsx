import { useState, type ReactNode } from 'react'
import type { Currency } from '../../api/settings'
import type { FacetOption, Facets } from '../../api/store'
import Icon from '../../components/ui/Icon'
import type { Settings } from '../../settings/settingsStore'
import { convertCents } from '../../utils/money'
import { priceLimit, setPrices, type FilterName } from './storeParams'
import styles from './StoreFilters.module.scss'

// Longer lists start folded to this many options.
const VISIBLE_OPTIONS = 8

type StoreFiltersProps = {
  facets: Facets
  params: URLSearchParams
  settings: Settings
  onToggle: (name: FilterName, value: string) => void
  onChange: (params: URLSearchParams) => void
}

function StoreFilters({ facets, params, settings, onToggle, onChange }: StoreFiltersProps) {
  const { currency } = settings
  const typed = (name: 'minPrice' | 'maxPrice') => {
    const cents = priceLimit(params, name, settings)
    return cents === null ? '' : String(cents / 100)
  }
  const min = typed('minPrice')
  const max = typed('maxPrice')
  const group = (title: string, name: FilterName, options: FacetOption[]) => (
    <FilterGroup title={title} options={options} selected={params.getAll(name)} onToggle={(value) => onToggle(name, value)} />
  )

  return (
    <>
      {/* The key resets what was typed when the URL's prices change, such as on "Clear all". */}
      <PriceFilter
        key={`${min}-${max}-${currency.code}`}
        min={min}
        max={max}
        range={facets.price}
        currency={currency}
        onApply={(low, high) => onChange(setPrices(params, low, high, currency.code))}
      />
      {group('Platform', 'platform', facets.platforms)}
      {group('Region', 'region', facets.regions)}
      {group('Product type', 'type', facets.types)}
      {group('Genre', 'genre', facets.genres)}
    </>
  )
}

type FilterGroupProps = {
  title: string
  options: FacetOption[]
  selected: string[]
  onToggle: (value: string) => void
}

function FilterGroup({ title, options, selected, onToggle }: FilterGroupProps) {
  const [expanded, setExpanded] = useState(false)
  if (options.length === 0) return null
  // A selected option is never folded away.
  const visible = expanded ? options : options.filter((o, index) => index < VISIBLE_OPTIONS || selected.includes(o.value))

  return (
    <Section title={title} count={selected.length}>
      <div role="group" aria-label={title}>
        {visible.map((option) => (
          <label key={option.value} className={styles.option}>
            <input type="checkbox" checked={selected.includes(option.value)} onChange={() => onToggle(option.value)} />
            <span className={styles.label}>{option.label}</span>
            <span className={styles.count}>{option.count}</span>
          </label>
        ))}
      </div>
      {options.length > VISIBLE_OPTIONS && (
        <button type="button" className={styles.more} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show less' : `Show all ${options.length}`}
        </button>
      )}
    </Section>
  )
}

// A box that folds shut, with a badge for how many options are ticked inside.
function Section({ title, count = 0, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <details className={styles.section} open>
      <summary className={styles.title}>
        {title}
        {count > 0 && (
          <span className={styles.badge}>
            {count}
            <span className="visually-hidden"> selected</span>
          </span>
        )}
        <Icon name="chevron-down" size={14} />
      </summary>
      {children}
    </details>
  )
}

type PriceFilterProps = {
  min: string
  max: string
  range: Facets['price']
  currency: Currency
  onApply: (min: string, max: string) => void
}

function PriceFilter({ min, max, range, currency, onApply }: PriceFilterProps) {
  const [low, setLow] = useState(min)
  const [high, setHigh] = useState(max)

  const whole = (cents: number, round: (n: number) => number) => String(round(convertCents(cents, currency.rate) / 100))
  const apply = () => {
    if (low !== min || high !== max) onApply(low, high)
  }

  return (
    <Section title={`Price range (${currency.code})`}>
      {/* Applies on Enter and when focus leaves the pair, so there is no button to find. */}
      <form
        className={styles.prices}
        onSubmit={(event) => {
          event.preventDefault()
          apply()
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) apply()
        }}
      >
        <input
          inputMode="decimal"
          aria-label="Lowest price"
          placeholder={range ? whole(range.minCents, Math.floor) : 'Min'}
          value={low}
          onChange={(event) => setLow(event.target.value)}
        />
        <span aria-hidden="true">–</span>
        <input
          inputMode="decimal"
          aria-label="Highest price"
          placeholder={range ? whole(range.maxCents, Math.ceil) : 'Max'}
          value={high}
          onChange={(event) => setHigh(event.target.value)}
        />
        {/* Without a submit button, Enter does nothing in a form with two fields. */}
        <button type="submit" className="visually-hidden" tabIndex={-1}>
          Apply
        </button>
      </form>
    </Section>
  )
}

export default StoreFilters
