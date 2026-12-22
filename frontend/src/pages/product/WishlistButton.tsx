import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import { getWishlistStatus, setWishlisted, type WishlistStatus } from '../../api/wishlist'
import { useUser, withToken } from '../../auth/authStore'
import Icon from '../../components/ui/Icon'
import { useRequest } from '../../hooks/useRequest'
import styles from './WishlistButton.module.scss'

function WishlistButton({ slug }: { slug: string }) {
  const user = useUser()
  // The key starts over when the visitor signs in or out.
  return <Ribbon key={user?.id ?? 'guest'} slug={slug} signedIn={user !== null} />
}

// The ribbon on a product page: how many people wishlisted the product, and a
// click to join or leave them. Guests see it too; clicking sends them to log in.
function Ribbon({ slug, signedIn }: { slug: string; signedIn: boolean }) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { state } = useRequest((signal) => withToken((token) => getWishlistStatus(slug, token, signal)), slug)
  const [changed, setChanged] = useState<WishlistStatus>()
  const [failed, setFailed] = useState(false)
  const saving = useRef(false)

  const status = changed ?? (state.status === 'success' ? state.data : undefined)
  const wishlisted = status?.wishlisted ?? false
  const logIn = () => navigate('/login', { state: { from: pathname + search } })

  async function toggle() {
    if (!signedIn) return logIn()
    if (saving.current) return
    saving.current = true
    setFailed(false)
    try {
      setChanged(await withToken((token) => setWishlisted(slug, !wishlisted, token)))
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) logIn()
      else setFailed(true)
    } finally {
      saving.current = false
    }
  }

  const label = wishlisted ? 'Remove from wishlist' : 'Add to wishlist'
  return (
    <div className={styles.wrapper}>
      <button type="button" className={[styles.ribbon, wishlisted && styles.active].filter(Boolean).join(' ')} title={label} onClick={toggle}>
        <span className="visually-hidden">{label}</span>
        <Icon name={wishlisted ? 'heart-filled' : 'heart'} size={20} />
        {status && (
          <span className={styles.count}>
            {status.count}
            <span className="visually-hidden"> {status.count === 1 ? 'person has' : 'people have'} wishlisted this</span>
          </span>
        )}
      </button>
      {failed && (
        <p className={styles.error} role="alert">
          Couldn't save. Try again.
        </p>
      )}
    </div>
  )
}

export default WishlistButton
