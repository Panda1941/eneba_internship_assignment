import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { getCategories, type Category } from '../../../api/home'
import BlockError from '../../../components/ui/BlockError'
import Icon, { type IconName } from '../../../components/ui/Icon'
import PlatformLogo from '../../../components/ui/PlatformLogo'
import Skeleton from '../../../components/ui/Skeleton'
import { useRequest } from '../../../hooks/useRequest'
import styles from './CategoriesBlock.module.scss'

const PLACEHOLDER_COUNT = 11

// The line icons keep some space around them that the logos don't, so they are
// drawn larger to look the same size.
const LOGO_SIZE = 32
const ICON_SIZE = 38

// How much of the visible row one arrow click scrolls.
const SCROLL_FRACTION = 0.8

const typeIcons: Record<string, IconName> = {
  game: 'gamepad',
  dlc: 'puzzle',
  gift_card: 'gift-card',
  subscription: 'subscription',
}

// Icons are presentation only; the categories themselves come from the API.
function CategoryIcon({ category }: { category: Category }) {
  if (category.kind === 'platform') return <PlatformLogo platform={category.value} size={LOGO_SIZE} />
  return <Icon name={typeIcons[category.value] ?? 'gamepad'} size={ICON_SIZE} />
}

type CategoriesBlockProps = {
  source: string
}

// A scrollable row of category shortcuts, each an icon with a label, linking
// to the store filtered to that category.
function CategoriesBlock({ source }: CategoriesBlockProps) {
  const { state, retry } = useRequest((signal) => getCategories(source, signal), source)

  if (state.status === 'loading') return <CategoriesSkeleton />
  if (state.status === 'error') return <BlockError message="Couldn't load categories." onRetry={retry} />
  if (state.data.length === 0) return null

  return (
    <CategoriesRow>
      {state.data.map((category) => (
        <li key={`${category.kind}:${category.value}`}>
          <Link className={styles.item} to={`/store?${category.kind}=${encodeURIComponent(category.value)}`}>
            <span className={styles.icon}>
              <CategoryIcon category={category} />
            </span>
            {category.label}
          </Link>
        </li>
      ))}
    </CategoriesRow>
  )
}

export function CategoriesSkeleton() {
  return (
    <CategoriesRow busy>
      {Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => (
        <li key={index} className={styles.item}>
          <Skeleton shape="circle" width={ICON_SIZE} height={ICON_SIZE} />
          <Skeleton shape="text" width={64} />
        </li>
      ))}
    </CategoriesRow>
  )
}

function CategoriesRow({ children, busy = false }: { children: ReactNode; busy?: boolean }) {
  const listRef = useRef<HTMLUListElement>(null)
  const [overflows, setOverflows] = useState(false)

  // The arrows are only there when the row doesn't fit.
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    // A pixel of slack absorbs subpixel rounding.
    const update = () => setOverflows(list.scrollWidth > list.clientWidth + 1)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(list)
    return () => observer.disconnect()
  }, [])

  function scroll(direction: 1 | -1) {
    const list = listRef.current
    if (list) list.scrollBy({ left: direction * list.clientWidth * SCROLL_FRACTION, behavior: 'smooth' })
  }

  return (
    <nav className={styles.wrapper} aria-label="Popular categories" aria-busy={busy}>
      {overflows && (
        <button type="button" className={styles.arrow} aria-label="Previous categories" onClick={() => scroll(-1)}>
          <Icon name="chevron-left" />
        </button>
      )}
      <ul ref={listRef} className={styles.list}>
        {children}
      </ul>
      {overflows && (
        <button type="button" className={styles.arrow} aria-label="Next categories" onClick={() => scroll(1)}>
          <Icon name="chevron-right" />
        </button>
      )}
    </nav>
  )
}

export default CategoriesBlock
