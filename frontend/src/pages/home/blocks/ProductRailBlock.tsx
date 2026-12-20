import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { getProducts } from '../../../api/home'
import ProductCard from '../../../components/product/ProductCard'
import ProductCardPlaceholder from '../../../components/product/ProductCardPlaceholder'
import BlockError from '../../../components/ui/BlockError'
import Icon from '../../../components/ui/Icon'
import Skeleton from '../../../components/ui/Skeleton'
import { useRequest } from '../../../hooks/useRequest'
import styles from './ProductRailBlock.module.scss'

const PLACEHOLDER_COUNT = 6

type ProductRailBlockProps = {
  title: string
  source: string
  linkUrl?: string
  // Draw the rail on the darker band.
  shaded?: boolean
}

// A titled row of product cards (best sellers, deals and the like) that
// scrolls sideways, as on eneba.com.
function ProductRailBlock({ title, source, linkUrl, shaded = false }: ProductRailBlockProps) {
  const { state, retry } = useRequest((signal) => getProducts(source, signal), source)
  const titleId = useId()

  if (state.status === 'loading') return <ProductRailSkeleton title={title} shaded={shaded} />
  if (state.status === 'error') {
    return <BlockError message={`Couldn't load ${title.toLowerCase()}.`} onRetry={retry} />
  }
  // An empty rail says nothing useful, so it is left out.
  if (state.data.length === 0) return null

  return (
    <RailBand shaded={shaded} labelledBy={titleId}>
      <h2 className={styles.title} id={titleId}>
        {title}
      </h2>
      <RailTrack label={title}>
        {state.data.map((product) => (
          <li key={product.id} className={styles.item}>
            <ProductCard product={product} />
          </li>
        ))}
      </RailTrack>
      {linkUrl && (
        <a className={styles.showAll} href={linkUrl}>
          Show all
        </a>
      )}
    </RailBand>
  )
}

function RailBand({ shaded, labelledBy, busy, children }: {
  shaded: boolean
  labelledBy?: string
  busy?: boolean
  children: ReactNode
}) {
  return (
    <section
      className={[styles.band, shaded && styles.shaded].filter(Boolean).join(' ')}
      aria-labelledby={labelledBy}
      aria-busy={busy}
    >
      <div className={styles.rail}>{children}</div>
    </section>
  )
}

// The horizontal scroller with prev and next arrows. An arrow shows only when
// there is more to scroll that way, and one click moves by the cards fully in view.
function RailTrack({ label, children }: { label: string; children: ReactNode }) {
  const listRef = useRef<HTMLUListElement>(null)
  const prevRef = useRef<HTMLButtonElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const [canScroll, setCanScroll] = useState({ prev: false, next: false })

  const update = useCallback(() => {
    const list = listRef.current
    if (!list) return
    // A pixel of slack absorbs subpixel rounding at either end.
    const prev = list.scrollLeft > 1
    const next = list.scrollLeft + list.clientWidth < list.scrollWidth - 1
    // An arrow that is about to disappear hands keyboard focus to the other
    // one, so focus never drops back to the top of the page.
    const focused = document.activeElement
    if (!next && focused === nextRef.current) prevRef.current?.focus()
    if (!prev && focused === prevRef.current) nextRef.current?.focus()
    // Scroll events fire many times a second; re-render only on a change.
    setCanScroll((current) => (current.prev === prev && current.next === next ? current : { prev, next }))
  }, [])

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    update()
    const observer = new ResizeObserver(update)
    observer.observe(list)
    return () => observer.disconnect()
  }, [update])

  function scroll(direction: 1 | -1) {
    const list = listRef.current
    const item = list?.firstElementChild
    if (!list || !(item instanceof HTMLElement)) return
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0
    const step = item.offsetWidth + gap
    const fullyVisible = Math.max(1, Math.floor((list.clientWidth + gap) / step))
    list.scrollBy({ left: direction * fullyVisible * step, behavior: 'smooth' })
  }

  return (
    <div className={styles.viewport}>
      <ul ref={listRef} className={styles.track} onScroll={update} aria-label={label}>
        {children}
      </ul>
      {canScroll.prev && (
        <button
          ref={prevRef}
          type="button"
          className={`${styles.arrow} ${styles.prev}`}
          aria-label={`Previous ${label.toLowerCase()}`}
          onClick={() => scroll(-1)}
        >
          <Icon name="chevron-left" />
        </button>
      )}
      {canScroll.next && (
        <button
          ref={nextRef}
          type="button"
          className={`${styles.arrow} ${styles.next}`}
          aria-label={`More ${label.toLowerCase()}`}
          onClick={() => scroll(1)}
        >
          <Icon name="chevron-right" />
        </button>
      )}
    </div>
  )
}

// The rail's shape while its products load. With no title yet (while the
// homepage layout itself loads), the heading is a skeleton too.
export function ProductRailSkeleton({ title, shaded = false }: { title?: string; shaded?: boolean }) {
  return (
    <RailBand shaded={shaded} busy>
      {title ? (
        <h2 className={styles.title}>{title}</h2>
      ) : (
        <Skeleton shape="text" width={200} height={28} className={styles.title} />
      )}
      <p className="visually-hidden">Loading</p>
      <div className={styles.viewport}>
        <ul className={styles.track}>
          {Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => (
            <li key={index} className={styles.item}>
              <ProductCardPlaceholder />
            </li>
          ))}
        </ul>
      </div>
    </RailBand>
  )
}

export default ProductRailBlock
