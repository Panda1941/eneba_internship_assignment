import { useEffect, type ReactNode } from 'react'
import { ApiError } from '../../api/client'
import { confirmOrder, type Order } from '../../api/orders'
import { withToken } from '../../auth/authStore'
import { settleCheckout } from '../../cart/openCheckout'
import BlockError from '../../components/ui/BlockError'
import EmptyState from '../../components/ui/EmptyState'
import Skeleton from '../../components/ui/Skeleton'
import { useRequest } from '../../hooks/useRequest'
import styles from './Orders.module.scss'

type OrderLoaderProps = {
  // From the URL, so it can be anything.
  id: string
  children: (order: Order, reload: () => void) => ReactNode
}

function OrderLoader({ id, children }: OrderLoaderProps) {
  const { state, retry } = useRequest(() => withToken((token) => confirmOrder(id, token)), id)
  const order = state.status === 'success' ? state.data : null

  useEffect(() => {
    if (order) settleCheckout(order)
  }, [order])

  if (order) return children(order, retry)
  if (state.status === 'error') {
    if (state.error instanceof ApiError && state.error.status === 404) {
      return <EmptyState icon="cart" title="Order not found" message="It may belong to another account." />
    }
    return (
      <main>
        <BlockError message="Couldn't load this order. If you paid, your key is safe." onRetry={retry} />
      </main>
    )
  }
  return (
    <main className={styles.page} aria-busy="true" aria-label="Loading order">
      <Skeleton shape="block" height={40} />
      <Skeleton shape="block" height={160} />
    </main>
  )
}

export default OrderLoader
