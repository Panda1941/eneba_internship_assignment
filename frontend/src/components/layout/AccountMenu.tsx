import { Link, useLocation } from 'react-router'
import { signOut, useUser } from '../../auth/authStore'
import Button from '../ui/Button'
import Icon from '../ui/Icon'
import styles from './AccountMenu.module.scss'
import HeaderPopover from './HeaderPopover'

// The header's account button: login and register links for guests, and the
// signed-in user's email with a way out for everyone else.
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
    <HeaderPopover label="My account" title="My account" trigger={<Icon name="user" size={26} />}>
      <p className={styles.email}>{user.email}</p>
      <Button variant="outline" onClick={signOut}>
        Log out
      </Button>
    </HeaderPopover>
  )
}

export default AccountMenu
