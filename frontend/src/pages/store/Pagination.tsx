import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import styles from './Pagination.module.scss'

type PaginationProps = {
  page: number
  pageCount: number
  linkTo: (page: number) => string
}

// The first and last page and the current one with its neighbours. A null is a gap.
function visiblePages(page: number, pageCount: number): (number | null)[] {
  const pages: (number | null)[] = []
  for (let n = 1; n <= pageCount; n++) {
    if (n === 1 || n === pageCount || Math.abs(n - page) <= 1) pages.push(n)
    else if (pages.at(-1) !== null) pages.push(null)
  }
  return pages
}

function Pagination({ page, pageCount, linkTo }: PaginationProps) {
  if (pageCount <= 1) return null
  return (
    <nav className={styles.pagination} aria-label="Pages">
      {page > 1 && (
        <Link className={styles.page} to={linkTo(page - 1)} aria-label="Previous page">
          <Icon name="chevron-left" size={16} />
        </Link>
      )}
      {visiblePages(page, pageCount).map((n, index) =>
        n === null ? (
          <span key={`gap-${index}`} aria-hidden="true">
            …
          </span>
        ) : (
          <Link
            key={n}
            className={[styles.page, n === page && styles.current].filter(Boolean).join(' ')}
            to={linkTo(n)}
            aria-label={`Page ${n}`}
            aria-current={n === page ? 'page' : undefined}
          >
            {n}
          </Link>
        ),
      )}
      {page < pageCount && (
        <Link className={styles.page} to={linkTo(page + 1)} aria-label="Next page">
          <Icon name="chevron-right" size={16} />
        </Link>
      )}
    </nav>
  )
}

export default Pagination
