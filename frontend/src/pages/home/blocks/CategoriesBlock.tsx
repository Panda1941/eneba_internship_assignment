import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { getCategories, type Category } from '../../../api/home'
import BlockError from '../../../components/ui/BlockError'
import Icon, { type IconName } from '../../../components/ui/Icon'
import Skeleton from '../../../components/ui/Skeleton'
import { useRequest } from '../../../hooks/useRequest'
import styles from './CategoriesBlock.module.scss'

const PLACEHOLDER_COUNT = 11

// How much of the visible row one arrow click scrolls.
const SCROLL_FRACTION = 0.8

const CONSOLE_PLATFORMS = new Set(['xbox', 'psn', 'nintendo'])

const typeIcons: Record<string, IconName> = {
  game: 'gamepad',
  dlc: 'layers',
  gift_card: 'gift',
  subscription: 'refresh',
}

// Icons are presentation only; the categories themselves come from the API.
function categoryIcon(category: Category): IconName {
  if (category.kind === 'type') return typeIcons[category.value] ?? 'gamepad'
  return CONSOLE_PLATFORMS.has(category.value) ? 'tv' : 'monitor'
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
              <Icon name={categoryIcon(category)} />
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
          <Skeleton shape="circle" width={32} height={32} />
          <Skeleton shape="text" width={64} />
        </li>
      ))}
    </CategoriesRow>
  )
}

function CategoriesRow({ children, busy = false }: { children: ReactNode; busy?: boolean }) {
  const listRef = useRef<HTMLUListElement>(null)

  function scroll(direction: 1 | -1) {
    const list = listRef.current
    if (list) list.scrollBy({ left: direction * list.clientWidth * SCROLL_FRACTION, behavior: 'smooth' })
  }

  return (
    <nav className={styles.wrapper} aria-label="Popular categories" aria-busy={busy}>
      <button type="button" className={styles.arrow} aria-label="Previous categories" onClick={() => scroll(-1)}>
        <Icon name="chevron-left" />
      </button>
      <ul ref={listRef} className={styles.list}>
        {children}
      </ul>
      <button type="button" className={styles.arrow} aria-label="Next categories" onClick={() => scroll(1)}>
        <Icon name="chevron-right" />
      </button>
    </nav>
  )
}

export default CategoriesBlock
