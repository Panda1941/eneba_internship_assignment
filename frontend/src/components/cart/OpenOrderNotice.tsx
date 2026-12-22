import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { confirmOrder, type Order } from '../../api/orders'
import { useUser, withToken } from '../../auth/authStore'
import { openCheckout, settleCheckout } from '../../cart/openCheckout'
import styles from './OpenOrderNotice.module.scss'

// Shows up when the buyer left the payment page without coming back to the shop.
// An unpaid order holds keys, which can make this cart look sold out; a paid one
// means the cart still lists games they already own.
function OpenOrderNotice() {
  const signedIn = useUser() !== null
  const [order, setOrder] = useState<Order | null>(null)

  useEffect(() => {
    const id = openCheckout()
    if (!signedIn || !id) return
    let left = false
    withToken((token) => confirmOrder(id, token)).then(
      (loaded) => {
        if (left) return
        settleCheckout(loaded)
        setOrder(loaded)
      },
      () => {
        // Tried again next time. It may also be another account's order, whose
        // owner still needs the reminder.
      },
    )
    return () => {
      left = true
    }
  }, [signedIn])

  if (!order || order.status === 'cancelled') return null
  return (
    <p className={styles.notice} role="status">
      {order.status === 'paid'
        ? 'Your last payment went through, so we took those games out of your cart. '
        : "You have an unpaid order that is holding keys, so they can look sold out here. "}
      <Link to={`/orders/${order.id}`}>{order.status === 'paid' ? 'Get your keys' : 'Pay for it or cancel it'}</Link>
    </p>
  )
}

export default OpenOrderNotice
