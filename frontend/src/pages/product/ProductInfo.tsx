import type { KeyboardEvent, Ref } from 'react'
import type { ProductDetail } from '../../api/products'
import { formatDate } from '../../utils/date'
import styles from './ProductInfo.module.scss'

export type InfoTab = 'description' | 'activation'

const tabs: { id: InfoTab; label: string }[] = [
  { id: 'description', label: 'Description' },
  { id: 'activation', label: 'Activation guide' },
]

type ProductInfoProps = {
  product: ProductDetail
  tab: InfoTab
  onTabChange: (tab: InfoTab) => void
  ref: Ref<HTMLElement>
}

// Genres, the description and activation guide in tabs, and the release facts.
function ProductInfo({ product, tab, onTabChange, ref }: ProductInfoProps) {
  const facts = [
    ['Release date', product.releaseDate && formatDate(product.releaseDate)],
    ['Developer', product.developer],
    ['Publisher', product.publisher],
    ['Platform', product.platformLabel],
    ['Region', product.regionLabel],
  ].filter(([, value]) => value)

  // There are two tabs, so either arrow key moves to the other one.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const other = tab === 'description' ? 'activation' : 'description'
    onTabChange(other)
    event.currentTarget.querySelector<HTMLButtonElement>(`#tab-${other}`)?.focus()
  }

  return (
    <section ref={ref} className={styles.info} tabIndex={-1} aria-labelledby="info-title">
      <h2 className={styles.title} id="info-title">
        Product information
      </h2>
      {product.genres.length > 0 && (
        <ul className={styles.genres} aria-label="Genres">
          {product.genres.map((genre) => (
            <li key={genre}>{genre}</li>
          ))}
        </ul>
      )}

      <div className={styles.tabs} role="tablist" aria-labelledby="info-title" onKeyDown={onKeyDown}>
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls="info-panel"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => onTabChange(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={styles.panel} id="info-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'description' ? (
          <p>{product.description || 'No description yet.'}</p>
        ) : (
          <ol className={styles.steps}>
            {product.activation.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}
      </div>

      <h2 className={styles.title}>Other information</h2>
      <dl className={styles.facts}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export default ProductInfo
