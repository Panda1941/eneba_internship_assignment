import { useRef } from 'react'
import Icon from '../../../components/ui/Icon'
import Skeleton from '../../../components/ui/Skeleton'
import styles from './CategoriesBlock.module.scss'

const PLACEHOLDER_COUNT = 11

// How much of the visible row one arrow click scrolls.
const SCROLL_FRACTION = 0.8

// A scrollable row of category shortcuts, each an icon with a label.
function CategoriesBlock() {
  const listRef = useRef<HTMLUListElement>(null)

  function scroll(direction: 1 | -1) {
    const list = listRef.current
    if (list) list.scrollBy({ left: direction * list.clientWidth * SCROLL_FRACTION, behavior: 'smooth' })
  }

  return (
    <section className={styles.wrapper} aria-label="Popular categories">
      <button type="button" className={styles.arrow} aria-label="Previous categories" onClick={() => scroll(-1)}>
        <Icon name="chevron-left" />
      </button>
      <ul ref={listRef} className={styles.list}>
        {Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => (
          <li key={index} className={styles.item}>
            <Skeleton shape="circle" width={32} height={32} />
            <Skeleton shape="text" width={64} />
          </li>
        ))}
      </ul>
      <button type="button" className={styles.arrow} aria-label="Next categories" onClick={() => scroll(1)}>
        <Icon name="chevron-right" />
      </button>
    </section>
  )
}

export default CategoriesBlock
