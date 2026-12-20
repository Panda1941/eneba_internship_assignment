import Skeleton from '../ui/Skeleton'
import styles from './ProductCard.module.scss'

// The shape of a product card (cover, badge, name, price) with no data in it.
function ProductCardPlaceholder() {
  return (
    <article className={styles.card} aria-hidden="true">
      <div className={styles.cover}>
        <Skeleton shape="block" className={styles.coverImage} />
        <Skeleton className={styles.badge} width={76} height={20} />
      </div>
      <div className={styles.body}>
        <Skeleton shape="text" width="90%" />
        <Skeleton shape="text" width="60%" />
        <div className={styles.price}>
          <Skeleton shape="text" width={36} height={12} />
          <Skeleton shape="text" width={80} height={20} />
        </div>
      </div>
    </article>
  )
}

export default ProductCardPlaceholder
