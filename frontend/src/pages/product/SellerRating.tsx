import Icon from '../../components/ui/Icon'
import styles from './SellerRating.module.scss'

function SellerRating({ rating }: { rating: number }) {
  return (
    <span className={styles.rating}>
      <Icon name="star" size={14} filled />
      <span className="visually-hidden">Seller rating </span>
      <strong>{rating.toFixed(2)}</strong> / 5
    </span>
  )
}

export default SellerRating
