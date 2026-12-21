import { Link } from 'react-router'
import type { CartOffer } from '../../api/offers'
import { setCartQuantity } from '../../cart/cartStore'
import Icon from '../ui/Icon'
import { formatPrice } from '../../utils/money'
import styles from './CartItem.module.scss'

type CartItemProps = {
  offer: CartOffer
  // How many the buyer asked for, and how many of those are in stock.
  wanted: number
  quantity: number
  compact: boolean
  onRemove: () => void
}

function CartItem({ offer, wanted, quantity, compact, onRemove }: CartItemProps) {
  const { product, seller, stock } = offer
  const soldOut = stock === 0

  return (
    <article className={[styles.item, compact && styles.compact].filter(Boolean).join(' ')}>
      <img className={styles.cover} src={product.imageUrl} alt="" />
      <div className={styles.text}>
        <p className={styles.seller}>
          Sold by <strong>{seller.name}</strong>
        </p>
        <h2 className={styles.name}>
          <Link to={`/products/${product.slug}`}>{product.name}</Link>
        </h2>
        {soldOut && <p className={styles.warning}>Sold out. Remove it or pick another seller.</p>}
        {!soldOut && wanted > stock && <p className={styles.warning}>Only {stock} left, so we lowered the quantity.</p>}
      </div>
      <button type="button" className={styles.remove} aria-label={`Remove ${product.name} from ${seller.name}`} onClick={onRemove}>
        <Icon name="trash" size={20} />
      </button>
      {!soldOut && (
        <div className={styles.amounts}>
          <div className={styles.quantity} role="group" aria-label={`Quantity of ${product.name} from ${seller.name}`}>
            <button
              type="button"
              aria-label="One less"
              disabled={quantity <= 1}
              onClick={() => setCartQuantity(offer.id, quantity - 1)}
            >
              <Icon name="minus" size={16} />
            </button>
            <span aria-live="polite">{quantity}</span>
            <button
              type="button"
              aria-label="One more"
              disabled={quantity >= stock}
              onClick={() => setCartQuantity(offer.id, quantity + 1)}
            >
              <Icon name="plus" size={16} />
            </button>
          </div>
          <strong className={styles.price}>{formatPrice(offer.priceCents * quantity)}</strong>
        </div>
      )}
    </article>
  )
}

export default CartItem
