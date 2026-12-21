import { Link, useLocation } from 'react-router'
import { signOut, useUser } from '../../auth/authStore'
import Button from '../ui/Button'
import Icon from '../ui/Icon'
import styles from './AccountMenu.module.scss'
import HeaderPopover from './HeaderPopover'

// The header's account button: a link to the login page for guests, and the
// signed-in user's email with a way out for everyone else.
function AccountMenu() {
  const user = useUser()
  const { pathname, search } = useLocation()

  if (!user) {
    return (
      <Link to="/login" state={{ from: pathname + search }} className={styles.login} aria-label="Log in or register">
        <Icon name="user" size={26} />
        <span>Log in | Register</span>
      </Link>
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
