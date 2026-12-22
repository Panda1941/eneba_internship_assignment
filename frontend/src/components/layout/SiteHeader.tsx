import { Link } from 'react-router'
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

  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <Link to="/" className={styles.logo}>
          <img src={logoUrl} alt="Eneba home" />
        </Link>

        <SearchBox />
        <SettingsButton />

        <div className={styles.actions}>
          <button type="button" className={styles.iconButton} aria-label="Wishlist">
            <Icon name="heart" size={26} />
          </button>
          <CartPopover />
          <AccountMenu />
        </div>
      </div>

      <nav className={styles.nav} aria-label="Categories">
        <div className={styles.navInner}>
          <CategoriesDrawer
            className={styles.navLink}
            categories={state.status === 'success' ? state.data : []}
          />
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
