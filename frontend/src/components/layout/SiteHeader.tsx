import Icon from '../ui/Icon'
import Skeleton from '../ui/Skeleton'
import styles from './SiteHeader.module.scss'

// Placeholder widths for nav links until categories come from the API.
const navPlaceholderWidths = [70, 90, 80, 70, 50, 80, 60, 90]

function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <a href="/" className={styles.logo} aria-label="Home">
          <span className={styles.logoMark} />
          <span className={styles.logoText}>eneba</span>
        </a>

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
          <button type="button" className={styles.iconButton} aria-label="Cart">
            <Icon name="cart" />
          </button>
          <a href="/login" className={styles.account} aria-label="Log in or register">
            <Icon name="user" />
            <span>Log in | Register</span>
          </a>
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
