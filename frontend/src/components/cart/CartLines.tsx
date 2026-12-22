import { useRef } from 'react'
import { switchOffer } from '../../cart/cartStore'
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
  const listRef = useRef<HTMLUListElement>(null)

  function switchTo(from: number, to: number) {
    // The button is about to go; keep keyboard focus in the list.
    listRef.current?.focus()
    switchOffer(from, to)
  }

  return (
    <ul className={styles.lines} ref={listRef} tabIndex={-1}>
      {lines.map(({ offerId, offer, gone, quantity, available }) => (
        <li key={offerId}>
          {offer && (
            <CartItem
              offer={offer}
              wanted={quantity}
              quantity={available}
              compact={compact}
              onRemove={() => onRemove(offerId)}
              onSwitch={(to) => switchTo(offerId, to)}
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
