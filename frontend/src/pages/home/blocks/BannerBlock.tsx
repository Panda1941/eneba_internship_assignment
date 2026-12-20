import Skeleton from '../../../components/ui/Skeleton'
import styles from './BannerBlock.module.scss'

const SIDE_PROMO_COUNT = 3

// Full-width hero: one large banner and narrow promo tiles beside it.
function BannerBlock() {
  return (
    <section className={styles.banner} aria-label="Featured">
      <div className={styles.main}>
        <Skeleton shape="block" className={styles.fill} />
        <div className={styles.mainContent}>
          <Skeleton shape="text" width="60%" height={48} />
          <Skeleton shape="text" width="40%" height={48} />
          <Skeleton className={styles.cta} />
        </div>
      </div>
      {Array.from({ length: SIDE_PROMO_COUNT }, (_, index) => (
        <div key={index} className={styles.promo}>
          <Skeleton shape="block" className={styles.fill} />
        </div>
      ))}
    </section>
  )
}

export default BannerBlock
