import { EURO, useFormatPrice, useSettings } from '../../settings/settingsStore'
import { formatMoney } from '../../utils/money'
import Skeleton from '../ui/Skeleton'
import styles from './CartTotal.module.scss'

type CartTotalProps = {
  count: number
  totalCents: number
  loading: boolean
}

function CartTotal({ count, totalCents, loading }: CartTotalProps) {
  const formatPrice = useFormatPrice()
  const { currency } = useSettings()

  return (
    <div>
      <div className={styles.total}>
        <span>
          Total{' '}
          {!loading && (
            <span className={styles.count}>
              ({count} {count === 1 ? 'item' : 'items'})
            </span>
          )}
        </span>
        {loading ? <Skeleton shape="text" width={100} /> : <strong>{formatPrice(totalCents)}</strong>}
      </div>
      {!loading && currency.code !== EURO.code && (
        <p className={styles.charged}>Approximate. You pay {formatMoney(totalCents, EURO.code)} in euros.</p>
      )}
    </div>
  )
}

export default CartTotal
