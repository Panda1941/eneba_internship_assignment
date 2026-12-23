import { Link, useLocation } from 'react-router'
import { signOut, useUser } from '../../auth/authStore'
import Icon from '../ui/Icon'
import styles from './AccountMenu.module.scss'
import HeaderPopover from './HeaderPopover'

// The header's account button: login and register links for guests, and the
// signed-in user's menu for everyone else.
function AccountMenu() {
  const user = useUser()
  const { pathname, search } = useLocation()

  if (!user) {
    const from = { from: pathname + search }
    return (
      <div className={styles.guest}>
        <Link to="/login" state={from} className={styles.link} aria-label="Log in">
          <Icon name="user" size={26} />
          <span className={styles.text}>Log in</span>
        </Link>
        <span className={styles.divider} aria-hidden="true" />
        <Link to="/register" state={from} className={`${styles.link} ${styles.register}`}>
          Register
        </Link>
      </div>
    )
  }
  return (
    <HeaderPopover label="My account" title="My account" hideHeader width={290} trigger={<Avatar email={user.email} />}>
      <div className={styles.user}>
        <Avatar email={user.email} />
        <div className={styles.details}>
          <p className={styles.name}>{nameFrom(user.email)}</p>
          <p className={styles.email}>{user.email}</p>
        </div>
      </div>
      <ul className={styles.menu}>
        <li>
          <Link to="/orders" className={styles.item}>
            <Icon name="cart-check" size={18} />
            Orders
          </Link>
        </li>
        <li>
          <Link to="/wishlist" className={styles.item}>
            <Icon name="heart" size={18} />
            Wishlist
          </Link>
        </li>
        <li>
          <button type="button" className={styles.item} onClick={signOut}>
            <Icon name="log-out" size={18} />
            Log out
          </button>
        </li>
      </ul>
    </HeaderPopover>
  )
}

// Accounts have no username, so the part before the @ stands in for one.
function nameFrom(email: string) {
  return email.slice(0, email.lastIndexOf('@'))
}

function Avatar({ email }: { email: string }) {
  return (
    <span className={styles.avatar} aria-hidden="true">
      {email.charAt(0).toUpperCase()}
    </span>
  )
}

export default AccountMenu
