import type { LoadedCartLine } from '../../cart/useCartLines'
import Button from '../ui/Button'
import Skeleton from '../ui/Skeleton'
import CartItem from './CartItem'
import styles from './CartLines.module.scss'

type CartLinesProps = {
  lines: LoadedCartLine[]
  onRemove: (offerId: number) => void
  // Smaller covers, for the header popover.
  compact?: boolean
}

function CartLines({ lines, onRemove, compact = false }: CartLinesProps) {
  return (
    <ul className={styles.lines}>
      {lines.map(({ offerId, offer, gone, quantity, available }) => (
        <li key={offerId}>
          {offer && (
            <CartItem
              offer={offer}
              wanted={quantity}
              quantity={available}
              compact={compact}
              onRemove={() => onRemove(offerId)}
            />
          )}
          {gone && (
            <div className={styles.gone}>
              <p>An offer in your cart is no longer sold.</p>
              <Button variant="outline" onClick={() => onRemove(offerId)}>
                Remove
              </Button>
            </div>
          )}
          {!offer && !gone && <Skeleton shape="block" height={compact ? 80 : 120} />}
        </li>
      ))}
    </ul>
  )
}

export default CartLines
