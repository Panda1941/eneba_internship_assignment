import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import logoUrl from '../../assets/eneba-logo.svg'
import { getCategories } from '../../api/home'
import { useRequest } from '../../hooks/useRequest'
import CartPopover from '../cart/CartPopover'
import SearchBox from '../search/SearchBox'
import Icon from '../ui/Icon'
import Skeleton from '../ui/Skeleton'
import SettingsButton from '../settings/SettingsButton'
import AccountMenu from './AccountMenu'
import CategoriesDrawer from './CategoriesDrawer'
import styles from './SiteHeader.module.scss'

const CATEGORIES_SOURCE = '/api/home/categories'

// Widths of the nav links' placeholders while the categories load.
const navPlaceholderWidths = [70, 90, 80, 70, 50, 80, 60, 90]

function SiteHeader() {
  const { state } = useRequest((signal) => getCategories(CATEGORIES_SOURCE, signal), CATEGORIES_SOURCE)

  const categories = state.status === 'success' ? state.data : []
  // Narrow screens hide the search box behind an icon. Remembering the page it
  // was opened on closes it again when a search leads to another one.
  const { key: page } = useLocation()
  const [searchOpenOn, setSearchOpenOn] = useState<string | null>(null)
  const searchOpen = searchOpenOn === page
  const searchRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (searchOpen) searchRef.current?.querySelector('input')?.focus()
  }, [searchOpen])

  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <CategoriesDrawer className={`${styles.iconButton} ${styles.narrowOnly}`} categories={categories} iconOnly />
        <Link to="/" className={styles.logo}>
          <img src={logoUrl} alt="Eneba home" />
        </Link>

        <div
          ref={searchRef}
          id="header-search"
          className={[styles.search, searchOpen && styles.searchOpen].filter(Boolean).join(' ')}
        >
          <SearchBox />
        </div>
        <div className={styles.settings}>
          <SettingsButton />
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.iconButton} ${styles.narrowOnly}`}
            aria-label={searchOpen ? 'Close search' : 'Open search'}
            aria-expanded={searchOpen}
            aria-controls="header-search"
            onClick={() => setSearchOpenOn(searchOpen ? null : page)}
          >
            <Icon name={searchOpen ? 'close' : 'search'} size={26} />
          </button>
          <Link to="/wishlist" className={styles.iconButton} aria-label="Wishlist">
            <Icon name="heart" size={26} />
          </Link>
          <CartPopover />
          <AccountMenu />
        </div>
      </div>

      <nav className={styles.nav} aria-label="Categories">
        <div className={styles.navInner}>
          <CategoriesDrawer className={styles.navLink} categories={categories} />
          <ul className={styles.navList}>
            {state.status === 'loading' &&
              navPlaceholderWidths.map((width, index) => (
                <li key={index}>
                  <Skeleton shape="text" width={width} />
                </li>
              ))}
            {state.status === 'success' &&
              state.data.map((category) => (
                <li key={`${category.kind}:${category.value}`}>
                  <Link className={styles.navLink} to={`/store?${category.kind}=${encodeURIComponent(category.value)}`}>
                    {category.label}
                  </Link>
                </li>
              ))}
          </ul>
          <Link to="/store?sort=discount" className={`${styles.navLink} ${styles.navHighlight}`}>
            Deals
          </Link>
        </div>
      </nav>
    </header>
  )
}

export default SiteHeader
