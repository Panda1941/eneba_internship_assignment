import { useRef } from 'react'
import { Link } from 'react-router'
import type { Category } from '../../api/home'
import logoUrl from '../../assets/eneba-logo.svg'
import Icon from '../ui/Icon'
import styles from './CategoriesDrawer.module.scss'

// The app's own pages; the categories come from the API.
const shopLinks = [
  { label: 'All products', to: '/store' },
  { label: 'Best sellers', to: '/store?sort=best-selling' },
  { label: 'Deals', to: '/store?sort=discount' },
  { label: 'New releases', to: '/store?sort=newest' },
]

type CategoriesDrawerProps = {
  // Style of the button that opens it.
  className: string
  categories: Category[]
  // Shows only the menu icon, for the phone header.
  iconOnly?: boolean
}

// The "Categories" button and the panel it opens at the left edge. A modal
// dialog handles Escape, focus and the backdrop.
function CategoriesDrawer({ className, categories, iconOnly = false }: CategoriesDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const linksOf = (kind: Category['kind']) =>
    categories
      .filter((category) => category.kind === kind)
      .map(({ value, label, productCount }) => ({
        label,
        to: `/store?${kind}=${encodeURIComponent(value)}`,
        count: productCount,
      }))

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label="Categories"
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        <Icon name="menu" size={iconOnly ? 26 : undefined} />
        {!iconOnly && 'Categories'}
      </button>
      <dialog
        ref={dialogRef}
        className={styles.drawer}
        aria-label="Categories"
        onClick={(event) => {
          // Close on the backdrop, and when a link leads to another page.
          const target = event.target as Element
          if (target === event.currentTarget || target.closest('a')) event.currentTarget.close()
        }}
      >
        {/* Fills the dialog, so only a press on the backdrop hits the dialog itself. */}
        <div className={styles.content}>
          <div className={styles.header}>
            <img src={logoUrl} alt="Eneba" />
            <button type="button" className={styles.close} aria-label="Close" onClick={() => dialogRef.current?.close()}>
              <Icon name="close" size={20} />
            </button>
          </div>
          <nav className={styles.groups} aria-label="All categories">
            <LinkGroup links={shopLinks} />
            <LinkGroup title="Product type" links={linksOf('type')} />
            <LinkGroup title="Platform" links={linksOf('platform')} />
          </nav>
        </div>
      </dialog>
    </>
  )
}

function LinkGroup({ title, links }: { title?: string; links: { label: string; to: string; count?: number }[] }) {
  if (links.length === 0) return null
  return (
    <div>
      {title && <h2 className={styles.title}>{title}</h2>}
      <ul>
        {links.map((link) => (
          <li key={link.to}>
            <Link className={styles.link} to={link.to}>
              {link.label}
              {link.count !== undefined && <span className={styles.count}>{link.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default CategoriesDrawer
