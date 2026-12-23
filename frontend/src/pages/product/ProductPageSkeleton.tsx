import Skeleton from '../../components/ui/Skeleton'
import styles from './ProductPage.module.scss'

const OFFER_COUNT = 3

function ProductPageSkeleton() {
  return (
    <main className={`${styles.wide} ${styles.page}`} aria-busy="true">
      <p className="visually-hidden">Loading</p>
      <Skeleton shape="text" width={240} className={styles.breadcrumbs} />
      <div className={styles.columns}>
        <div className={styles.intro}>
          <Skeleton shape="block" className={styles.cover} />
          <div className={styles.summary}>
            <Skeleton shape="text" width="80%" height={32} />
            <Skeleton height={140} />
          </div>
        </div>
        <div className={styles.buy}>
          <Skeleton shape="block" height={260} />
        </div>
        <div className={styles.details}>
          {Array.from({ length: OFFER_COUNT }, (_, index) => (
            <Skeleton key={index} shape="block" height={90} />
          ))}
        </div>
      </div>
    </main>
  )
}

export default ProductPageSkeleton
