import { Link } from 'react-router'
import type { ProductDetail } from '../../api/products'
import Price from '../../components/product/Price'
import { useFormatPrice } from '../../settings/settingsStore'
import styles from './BuyBox.module.scss'
import OfferActions from './OfferActions'
import SellerRating from './SellerRating'
import StockNote from '../../components/product/StockNote'

// The cheapest offer, ready to buy, with a way down to the others.
function BuyBox({ product }: { product: ProductDetail }) {
  const formatPrice = useFormatPrice()
  const [best, next] = product.offers

  if (!best) {
    return (
      <div className={styles.box}>
        <p className={styles.label}>Out of stock</p>
        <p className={styles.soldOut}>No seller has a key for this product right now.</p>
      </div>
    )
  }

  const others = product.offers.length - 1
  return (
    <div className={styles.box}>
      <p className={styles.label}>Best price</p>
      <Price priceCents={best.priceCents} msrpCents={product.msrpCents} large />
      <div className={styles.seller}>
        <p>
          Sold by <strong>{best.seller.name}</strong>
        </p>
        <SellerRating rating={best.seller.rating} />
      </div>
      <StockNote stock={best.stock} />
      <div className={styles.actions}>
        <OfferActions offer={best} buyVariant="primary" />
      </div>
      {next && (
        <Link className={styles.more} to="#offers">
          {others} more {others === 1 ? 'offer' : 'offers'} from {formatPrice(next.priceCents)}
        </Link>
      )}
    </div>
  )
}

export default BuyBox
