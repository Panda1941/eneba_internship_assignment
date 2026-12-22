import { Link, useParams } from 'react-router'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import OrderDetails from './OrderDetails'
import OrderLoader from './OrderLoader'
import styles from './Orders.module.scss'
import UnpaidOrder from './UnpaidOrder'

function OrderPage() {
  const { id = '' } = useParams()
  useDocumentTitle('Order')

  return (
    <OrderLoader key={id} id={id}>
      {(order, reload) =>
        order.status === 'paid' ? (
          <main className={styles.page}>
            <Link to="/orders" className={styles.back}>
              All orders
            </Link>
            <h1>Order #{order.id}</h1>
            <OrderDetails order={order} />
          </main>
        ) : (
          <UnpaidOrder order={order} reload={reload} />
        )
      }
    </OrderLoader>
  )
}

export default OrderPage
