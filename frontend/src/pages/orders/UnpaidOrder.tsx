import { useState } from 'react'
import { cancelOrder, type Order } from '../../api/orders'
import { withToken } from '../../auth/authStore'
import { rememberCheckout } from '../../cart/openCheckout'
import Button, { ButtonLink } from '../../components/ui/Button'
import { formatDateTime } from '../../utils/date'
import OrderDetails from './OrderDetails'
import styles from './Orders.module.scss'

type UnpaidOrderProps = {
  order: Order
  // Loads the order again.
  reload: () => void
}

// An order that waits for its payment, or was given up.
function UnpaidOrder({ order, reload }: UnpaidOrderProps) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const { paymentUrl } = order

  async function cancel() {
    setBusy(true)
    setFailed(false)
    try {
      await withToken((token) => cancelOrder(String(order.id), token))
      reload()
    } catch {
      setBusy(false)
      setFailed(true)
    }
  }

  if (order.status === 'cancelled') {
    return (
      <main className={styles.page}>
        <h1>This order was cancelled</h1>
        <p className={styles.note}>It wasn't paid in time or was given up, so its keys went back on sale.</p>
        <div className={styles.actions}>
          <ButtonLink to="/cart">Back to cart</ButtonLink>
        </div>
      </main>
    )
  }

  return (
    <main className={styles.page}>
      <h1>Waiting for your payment</h1>
      <p className={styles.note}>Your keys are held until {formatDateTime(order.expiresAt)}.</p>
      <OrderDetails order={order} />
      {failed && (
        <p className={styles.error} role="alert">
          Couldn't cancel the order. Try again.
        </p>
      )}
      <div className={styles.actions}>
        {paymentUrl && (
          <Button
            disabled={busy}
            onClick={() => {
              rememberCheckout(order.id)
              window.location.assign(paymentUrl)
            }}
          >
            Continue to payment
          </Button>
        )}
        <Button variant="outline" disabled={busy} onClick={reload}>
          I've paid, check again
        </Button>
        <Button variant="outline" disabled={busy} onClick={cancel}>
          Cancel order
        </Button>
      </div>
    </main>
  )
}

export default UnpaidOrder
