import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import type { Order } from '../../api/orders'
import { removeFromCart } from '../../cart/cartStore'
import { finishCheckout } from '../../cart/openCheckout'
import { ButtonLink } from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import OrderLoader from './OrderLoader'
import OrderDetails from './OrderDetails'
import styles from './Orders.module.scss'
import UnpaidOrder from './UnpaidOrder'

// Stripe sends the buyer here after paying.
function CheckoutSuccessPage() {
  useDocumentTitle('Get your key')
  const [params] = useSearchParams()

  return (
    <OrderLoader id={params.get('order') ?? ''}>
      {(order, reload) => (order.status === 'paid' ? <Success order={order} /> : <UnpaidOrder order={order} reload={reload} />)}
    </OrderLoader>
  )
}

function Success({ order }: { order: Order }) {
  useEffect(() => {
    if (finishCheckout(order.id)) removeFromCart(...order.items.map((item) => item.offerId))
  }, [order])

  const many = order.items.length > 1
  return (
    <main className={styles.page}>
      <h1 className={styles.success}>
        <Icon name="circle-check" size={32} />
        Payment received. {many ? 'Here are your keys' : "Here's your key"}
      </h1>
      <OrderDetails order={order} />
      <div className={styles.actions}>
        <ButtonLink to="/store">Keep shopping</ButtonLink>
        <ButtonLink to="/orders" variant="outline">
          All orders
        </ButtonLink>
      </div>
      <p className={styles.note}>{many ? 'These keys stay' : 'This key stays'} in your orders, so you can come back any time.</p>
    </main>
  )
}

export default CheckoutSuccessPage
