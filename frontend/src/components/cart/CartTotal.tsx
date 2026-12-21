import { formatPrice } from '../../utils/money'
import Skeleton from '../ui/Skeleton'
import styles from './CartTotal.module.scss'

type CartTotalProps = {
  count: number
  totalCents: number
  loading: boolean
}

function CartTotal({ count, totalCents, loading }: CartTotalProps) {
  return (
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
  )
}

export default CartTotal
