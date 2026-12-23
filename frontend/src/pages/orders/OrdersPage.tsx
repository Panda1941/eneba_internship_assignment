import { Link } from 'react-router'
import { getOrders, type Order } from '../../api/orders'
import { withToken } from '../../auth/authStore'
import BlockError from '../../components/ui/BlockError'
import EmptyState from '../../components/ui/EmptyState'
import Icon from '../../components/ui/Icon'
import Skeleton from '../../components/ui/Skeleton'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useRequest } from '../../hooks/useRequest'
import { EURO } from '../../settings/settingsStore'
import { formatDateTime } from '../../utils/date'
import { formatMoney } from '../../utils/money'
import styles from './Orders.module.scss'

function OrdersPage() {
  useDocumentTitle('Orders')
  const { state, retry } = useRequest((signal) => withToken((token) => getOrders(token, signal)), 'orders')

  if (state.status === 'success' && state.data.length === 0) {
    return <EmptyState icon="cart-check" title="No orders yet" message="Games you buy show up here, together with their keys." />
  }
  return (
    <main className={styles.page} aria-busy={state.status === 'loading'}>
      <h1>Orders</h1>
      {state.status === 'loading' && <Skeleton shape="block" height={100} />}
      {state.status === 'error' && <BlockError message="Couldn't load your orders." onRetry={retry} />}
      {state.status === 'success' && (
        <ul className={styles.list}>
          {state.data.map((order) => (
            <li key={order.id}>
              <OrderRow order={order} />
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

function OrderRow({ order }: { order: Order }) {
  const products = [...new Map(order.items.map((item) => [item.product.slug, item.product])).values()]
  return (
    <Link to={`/orders/${order.id}`} className={styles.row}>
      {products[0] && <img src={products[0].imageUrl} alt="" />}
      <div className={styles.rowText}>
        <p className={styles.rowName}>
          {products[0]?.name}
          {products.length > 1 && ` and ${products.length - 1} more`}
        </p>
        <p className={styles.rowMeta}>
          #{order.id} · {formatDateTime(order.paidAt ?? order.createdAt)} · {order.items.length}{' '}
          {order.items.length === 1 ? 'key' : 'keys'}
        </p>
        <p className={order.status === 'paid' ? styles.paid : styles.pending}>
          {order.status === 'paid' ? 'Paid' : 'Waiting for payment'}
        </p>
      </div>
      <strong>{formatMoney(order.totalCents, EURO.code)}</strong>
      <Icon name="chevron-right" size={18} />
    </Link>
  )
}

export default OrdersPage
