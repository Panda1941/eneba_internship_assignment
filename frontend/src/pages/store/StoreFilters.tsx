import { useState } from 'react'
import type { FacetOption, Facets } from '../../api/store'
import Button from '../../components/ui/Button'
import { setPrices, type FilterName } from './storeParams'
import styles from './StoreFilters.module.scss'

// Longer lists start folded to this many options.
const VISIBLE_OPTIONS = 8

type StoreFiltersProps = {
  facets: Facets
  params: URLSearchParams
  onToggle: (name: FilterName, value: string) => void
  onChange: (params: URLSearchParams) => void
}

function StoreFilters({ facets, params, onToggle, onChange }: StoreFiltersProps) {
  const min = params.get('minPrice') ?? ''
  const max = params.get('maxPrice') ?? ''
  const group = (title: string, name: FilterName, options: FacetOption[]) => (
    <FilterGroup title={title} options={options} selected={params.getAll(name)} onToggle={(value) => onToggle(name, value)} />
  )

  return (
    <>
      {/* The key resets what was typed when the URL's prices change, such as on "Clear all". */}
      <PriceFilter
        key={`${min}-${max}`}
        min={min}
        max={max}
        range={facets.price}
        onApply={(low, high) => onChange(setPrices(params, low, high))}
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
    <fieldset className={styles.group}>
      <legend className={styles.title}>{title}</legend>
      {visible.map((option) => (
        <label key={option.value} className={styles.option}>
          <input type="checkbox" checked={selected.includes(option.value)} onChange={() => onToggle(option.value)} />
          <span className={styles.label}>{option.label}</span>
          <span className={styles.count}>{option.count}</span>
        </label>
      ))}
      {options.length > VISIBLE_OPTIONS && (
        <button type="button" className={styles.more} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show less' : `Show all ${options.length}`}
        </button>
      )}
    </fieldset>
  )
}

type PriceFilterProps = {
  min: string
  max: string
  range: Facets['price']
  onApply: (min: string, max: string) => void
}

function PriceFilter({ min, max, range, onApply }: PriceFilterProps) {
  const [low, setLow] = useState(min)
  const [high, setHigh] = useState(max)

  return (
    <form
      className={styles.group}
      onSubmit={(event) => {
        event.preventDefault()
        onApply(low, high)
      }}
    >
      <h3 className={styles.title}>Price, €</h3>
      <div className={styles.prices}>
        <input
          inputMode="decimal"
          aria-label="Lowest price in euros"
          placeholder={range ? String(Math.floor(range.minCents / 100)) : 'Min'}
          value={low}
          onChange={(event) => setLow(event.target.value)}
        />
        <span aria-hidden="true">–</span>
        <input
          inputMode="decimal"
          aria-label="Highest price in euros"
          placeholder={range ? String(Math.ceil(range.maxCents / 100)) : 'Max'}
          value={high}
          onChange={(event) => setHigh(event.target.value)}
        />
        <Button type="submit" variant="outline">
          Apply
        </Button>
      </div>
    </form>
  )
}

export default StoreFilters
