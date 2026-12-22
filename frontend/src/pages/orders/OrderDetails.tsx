import { useState } from 'react'
import { Link } from 'react-router'
import type { Order, OrderItem } from '../../api/orders'
import Icon from '../../components/ui/Icon'
import { EURO } from '../../settings/settingsStore'
import { formatDateTime } from '../../utils/date'
import { formatMoney } from '../../utils/money'
import styles from './OrderDetails.module.scss'

// Everything bought in one order, with its keys once it is paid.
function OrderDetails({ order }: { order: Order }) {
  return (
    <>
      <p className={styles.meta}>
        Order #{order.id} · {formatDateTime(order.paidAt ?? order.createdAt)} ·{' '}
        <strong>{formatMoney(order.totalCents, EURO.code)}</strong>
      </p>
      <ul className={styles.products}>
        {groupByOffer(order.items).map((items) => (
          <li key={items[0].offerId}>
            <BoughtProduct items={items} paid={order.status === 'paid'} />
          </li>
        ))}
      </ul>
    </>
  )
}

function BoughtProduct({ items, paid }: { items: OrderItem[]; paid: boolean }) {
  const { product, sellerName, priceCents } = items[0]
  return (
    <article className={styles.product}>
      <img className={styles.cover} src={product.imageUrl} alt="" />
      <div className={styles.body}>
        <p className={styles.seller}>
          Sold by <strong>{sellerName}</strong>
        </p>
        <h2 className={styles.name}>
          <Link to={`/products/${product.slug}`}>{product.name}</Link>
        </h2>
        <p className={styles.price}>
          {items.length > 1 && `${items.length} × `}
          {formatMoney(priceCents, EURO.code)}
        </p>
        {items.map((item) => item.key && <ProductKey key={item.id} code={item.key} />)}
        {paid && (
          <details className={styles.guide}>
            <summary>How to activate on {product.platformLabel}</summary>
            {product.activation.notice && <p>{product.activation.notice}</p>}
            <ol>
              {product.activation.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </details>
        )}
      </div>
    </article>
  )
}

// Hidden until asked for, so a key doesn't leak in a screenshot or on a stream.
// Copying works without showing it.
function ProductKey({ code }: { code: string }) {
  const [shown, setShown] = useState(false)
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // The browser refused, so show the code to select by hand.
      setShown(true)
    }
  }

  return (
    <div className={styles.key}>
      <Icon name="key" size={20} />
      {/* What is blurred is a stand-in, because a blurred real key could be read back from a picture. */}
      {shown ? (
        <code>{code}</code>
      ) : (
        <code>
          <span className={styles.hidden} aria-hidden="true">
            {code.replace(/[^-]/g, 'X')}
          </span>
          <span className="visually-hidden">Key hidden</span>
        </code>
      )}
      <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? 'Hide key' : 'Show key'}>
        {shown ? 'Hide' : 'Show'}
      </button>
      <button type="button" onClick={copy} aria-label={copied ? 'Key copied' : 'Copy key'}>
        <Icon name={copied ? 'check' : 'copy'} size={18} />
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  )
}

function groupByOffer(items: OrderItem[]): OrderItem[][] {
  const groups = new Map<number, OrderItem[]>()
  for (const item of items) groups.set(item.offerId, [...(groups.get(item.offerId) ?? []), item])
  return [...groups.values()]
}

export default OrderDetails
