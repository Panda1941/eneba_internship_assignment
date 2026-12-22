import { useFormatPrice } from '../../settings/settingsStore'
import { discountPercent } from '../../utils/money'
import styles from './Price.module.scss'

type PriceProps = {
  priceCents: number
  msrpCents: number | null
  large?: boolean
}

// A price with the struck-through reference price and discount above it, when
// there is one.
function Price({ priceCents, msrpCents, large = false }: PriceProps) {
  const formatPrice = useFormatPrice()
  const discount = discountPercent(priceCents, msrpCents)

  return (
    <div className={[styles.price, large && styles.large].filter(Boolean).join(' ')}>
      {discount !== null && msrpCents !== null && (
        <span className={styles.reference}>
          <span className="visually-hidden">Reference price </span>
          <s>{formatPrice(msrpCents)}</s> <span className={styles.discount}>-{discount}%</span>
        </span>
      )}
      <span className={styles.amount}>{formatPrice(priceCents)}</span>
    </div>
  )
}

export default Price
