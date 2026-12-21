import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getBanners, type Banner } from '../../../api/home'
import BlockError from '../../../components/ui/BlockError'
import Skeleton from '../../../components/ui/Skeleton'
import { useRequest } from '../../../hooks/useRequest'
import styles from './BannerBlock.module.scss'

const SKELETON_PROMO_COUNT = 3
const ROTATE_EVERY_MS = 7000

type BannerBlockProps = {
  source: string
}

function BannerBlock({ source }: BannerBlockProps) {
  const { state, retry } = useRequest((signal) => getBanners(source, signal), source)

  if (state.status === 'loading') return <BannerSkeleton />
  if (state.status === 'error') return <BlockError message="Couldn't load featured deals." onRetry={retry} />
  if (state.data.length === 0) return null
  return <BannerCarousel banners={state.data} />
}

// Eneba's hero carousel: the active slide is wide, the others are narrow
// tiles beside it. Clicking a tile makes it active; the active slide links to
// its deal. Slides advance on their own unless the pointer or focus is on the
// carousel, or the visitor prefers reduced motion.
function BannerCarousel({ banners }: { banners: Banner[] }) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  // Set when a tile is picked, so focus follows it to the slide's link
  // instead of dropping to the page when the tile's button unmounts.
  const focusActiveLink = useRef(false)

  function pick(index: number) {
    focusActiveLink.current = true
    setActive(index)
  }

  useEffect(() => {
    if (paused || banners.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Depends on `active` so a click restarts the countdown.
    const timer = window.setTimeout(() => setActive((active + 1) % banners.length), ROTATE_EVERY_MS)
    return () => window.clearTimeout(timer)
  }, [active, paused, banners.length])

  return (
    <section
      className={styles.banner}
      aria-roledescription="carousel"
      aria-label="Featured deals"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false)
      }}
    >
      {banners.map((banner, index) => {
        const isActive = index === active
        return (
          <div
            key={banner.id}
            className={[styles.slide, isActive && styles.active].filter(Boolean).join(' ')}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${banners.length}`}
          >
            {isActive ? (
              <Link
                className={styles.link}
                to={banner.linkUrl}
                ref={(link) => {
                  if (link && focusActiveLink.current) {
                    focusActiveLink.current = false
                    link.focus()
                  }
                }}
              >
                <img className={styles.image} src={banner.imageUrl} alt="" />
                <span className={styles.content}>
                  <span className={styles.title}>{banner.title}</span>
                  <span className={styles.cta}>Shop now</span>
                </span>
              </Link>
            ) : (
              <button type="button" className={styles.link} onClick={() => pick(index)}>
                <img className={styles.image} src={banner.imageNarrowUrl} alt="" />
                <span className="visually-hidden">Show {banner.title}</span>
              </button>
            )}
          </div>
        )
      })}
      {/* Narrow screens hide the tiles, so dots pick a slide there. */}
      <div className={styles.dots}>
        {banners.map((banner, index) => (
          <button
            key={banner.id}
            type="button"
            className={styles.dot}
            aria-label={`Show ${banner.title}`}
            aria-current={index === active}
            onClick={() => setActive(index)}
          />
        ))}
      </div>
    </section>
  )
}

// One large banner and narrow promo tiles beside it, with no data in them.
export function BannerSkeleton() {
  return (
    <section className={styles.banner} aria-busy="true" aria-label="Featured deals">
      <div className={`${styles.slide} ${styles.active}`}>
        <Skeleton shape="block" className={styles.fill} />
        <div className={styles.skeletonContent}>
          <Skeleton shape="text" width="60%" height={48} />
          <Skeleton shape="text" width="40%" height={48} />
          <Skeleton className={styles.skeletonCta} />
        </div>
      </div>
      {Array.from({ length: SKELETON_PROMO_COUNT }, (_, index) => (
        <div key={index} className={styles.slide}>
          <Skeleton shape="block" className={styles.fill} />
        </div>
      ))}
    </section>
  )
}

export default BannerBlock
