import Icon from '../../../components/ui/Icon'
import Skeleton from '../../../components/ui/Skeleton'
import styles from './CategoriesBlock.module.scss'

const PLACEHOLDER_COUNT = 11

// A scrollable row of category shortcuts, each an icon with a label.
function CategoriesBlock() {
  return (
    <section className={styles.wrapper} aria-label="Categories">
      <button type="button" className={styles.arrow} aria-label="Previous categories">
        <Icon name="chevron-left" />
      </button>
      <ul className={styles.list}>
        {Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => (
          <li key={index} className={styles.item}>
            <Skeleton shape="circle" width={32} height={32} />
            <Skeleton shape="text" width={64} />
          </li>
        ))}
      </ul>
      <button type="button" className={styles.arrow} aria-label="Next categories">
        <Icon name="chevron-right" />
      </button>
    </section>
  )
}

export default CategoriesBlock
