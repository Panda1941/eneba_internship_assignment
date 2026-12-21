import { Link } from 'react-router'
import logoUrl from '../../assets/eneba-logo.svg'
import { cartCount, useCart } from '../../cart/cartStore'
import Icon from '../ui/Icon'
import Skeleton from '../ui/Skeleton'
import styles from './SiteHeader.module.scss'

// Placeholder widths for nav links until categories come from the API.
const navPlaceholderWidths = [70, 90, 80, 70, 50, 80, 60, 90]

function SiteHeader() {
  const count = cartCount(useCart())

  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <Link to="/" className={styles.logo}>
          <img src={logoUrl} alt="Eneba home" />
        </Link>

        <form className={styles.search} role="search" onSubmit={(event) => event.preventDefault()}>
          <Icon name="search" />
          <label htmlFor="site-search" className="visually-hidden">
            Search
          </label>
          <input id="site-search" type="search" placeholder="Search for games, top-ups and more" />
        </form>

        <div className={styles.actions}>
          <button type="button" className={styles.iconButton} aria-label="Wishlist">
            <Icon name="heart" />
          </button>
          <Link to="/cart" className={styles.iconButton} aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}>
            <Icon name="cart" />
            {count > 0 && <span className={styles.badge}>{count}</span>}
          </Link>
          <Link to="/login" className={styles.account} aria-label="Log in or register">
            <Icon name="user" />
            <span>Log in | Register</span>
          </Link>
        </div>
      </div>

      <nav className={styles.nav} aria-label="Categories">
        <div className={styles.navInner}>
          <button type="button" className={styles.navLink}>
            <Icon name="menu" />
            Categories
          </button>
          <ul className={styles.navList}>
            {navPlaceholderWidths.map((width, index) => (
              <li key={index}>
                <Skeleton shape="text" width={width} />
              </li>
            ))}
          </ul>
          <Skeleton className={styles.navHighlight} width={160} />
        </div>
      </nav>
    </header>
  )
}

export default SiteHeader
