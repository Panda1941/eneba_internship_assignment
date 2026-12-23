import { Link } from 'react-router'
import { signOut, useUser } from '../../auth/authStore'
import SettingsButton from '../settings/SettingsButton'
import styles from './SiteFooter.module.scss'

const REPO_URL = 'https://github.com/Panda1941/eneba_internship_assignment'
const YEAR = new Date().getFullYear()

type FooterLink = { label: string; href: string; external?: boolean }
type FooterColumn = { title: string; links: FooterLink[] }

// Site navigation, not catalog content: these are the app's own pages.
const shop: FooterColumn = {
  title: 'Shop',
  links: [
    { label: 'All products', href: '/store' },
    { label: 'Best sellers', href: '/store?sort=best-selling' },
    { label: 'Deals', href: '/store?sort=discount' },
    { label: 'New releases', href: '/store?sort=newest' },
  ],
}

const guestAccount: FooterColumn = {
  title: 'Account',
  links: [
    { label: 'Log in', href: '/login' },
    { label: 'Create account', href: '/register' },
    { label: 'Cart', href: '/cart' },
  ],
}

const userAccount: FooterColumn = {
  title: 'Account',
  links: [
    { label: 'Orders', href: '/orders' },
    { label: 'Wishlist', href: '/wishlist' },
    { label: 'Cart', href: '/cart' },
  ],
}

const about: FooterColumn = {
  title: 'About this project',
  links: [
    { label: 'Source code', href: REPO_URL, external: true },
    { label: 'Assignment brief', href: `${REPO_URL}/blob/main/docs/REQUIREMENTS.md`, external: true },
    { label: 'AI conversation logs', href: `${REPO_URL}/tree/main/docs/ai-logs`, external: true },
  ],
}

// Eneba-style footer: link columns, then the legal line and settings.
function SiteFooter() {
  const user = useUser()
  const account = user ? userAccount : guestAccount

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <nav className={styles.columns} aria-label="Footer">
          {[shop, account, about].map((column) => (
            <div key={column.title}>
              <h2 className={styles.heading}>{column.title}</h2>
              <ul className={styles.links}>
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a href={link.href} target="_blank" rel="noreferrer">
                        {link.label}
                      </a>
                    ) : (
                      <Link to={link.href}>{link.label}</Link>
                    )}
                  </li>
                ))}
                {column === userAccount && (
                  <li>
                    <button type="button" className={styles.logOut} onClick={signOut}>
                      Log out
                    </button>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </nav>

        <div className={styles.bottom}>
          <p className={styles.legal}>
            © {YEAR} Eneba-style marketplace demo, built as an internship assignment. Not affiliated
            with Eneba. No real money or game keys change hands.
          </p>
          <SettingsButton className={styles.settings} />
        </div>
      </div>
    </footer>
  )
}

export default SiteFooter
