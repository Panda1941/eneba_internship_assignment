import { useRef } from 'react'
import { getOffers } from '../../api/offers'
import { removeFromCart, useCart, type CartLine } from '../../cart/cartStore'
import BlockError from '../../components/ui/BlockError'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Skeleton from '../../components/ui/Skeleton'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useRequest } from '../../hooks/useRequest'
import { formatPrice } from '../../utils/money'
import CartItem from './CartItem'
import styles from './CartPage.module.scss'

function CartPage() {
  useDocumentTitle('Cart')
  const cart = useCart()

  if (cart.length === 0) {
    return <EmptyState title="Your cart is empty" message="Pick a game, compare its sellers and add the offer you like." />
  }
  return <FilledCart cart={cart} />
}

function FilledCart({ cart }: { cart: CartLine[] }) {
  const ids = cart.map((line) => line.offerId)
  const { state, retry } = useRequest(
    async (signal) => ({ ids, offers: await getOffers(ids, signal) }),
    ids.join(','),
  )
  const titleRef = useRef<HTMLHeadingElement>(null)

  function remove(offerId: number) {
    removeFromCart(offerId)
    // The remove button is gone now, so keyboard focus goes to the heading.
    titleRef.current?.focus()
  }

  if (state.status === 'error') {
    return (
      <main>
        <BlockError message="Couldn't load your cart." onRetry={retry} />
      </main>
    )
  }

  const loaded = state.status === 'success' ? state.data : null
  const lines = cart.map((line) => {
    const offer = loaded?.offers.find((candidate) => candidate.id === line.offerId)
    return {
      ...line,
      offer,
      // Not in the response although asked for: the seller deleted the offer.
      // Otherwise it was just added in another tab and is still loading.
      gone: !offer && loaded !== null && loaded.ids.includes(line.offerId),
      // What can be bought now, which may be less than what was put in the cart.
      available: offer ? Math.min(line.quantity, offer.stock) : 0,
    }
  })
  const count = lines.reduce((sum, line) => sum + line.available, 0)
  const totalCents = lines.reduce((sum, line) => sum + line.available * (line.offer?.priceCents ?? 0), 0)
  const loading = lines.some((line) => !line.offer && !line.gone)

  return (
    <main className={styles.page}>
      <section className={styles.panel} aria-labelledby="cart-title" aria-busy={loading}>
        <h1 className={styles.title} id="cart-title" ref={titleRef} tabIndex={-1}>
          My cart
        </h1>
        <ul className={styles.items}>
          {lines.map((line) => (
            <li key={line.offerId}>
              {line.offer && (
                <CartItem
                  offer={line.offer}
                  wanted={line.quantity}
                  quantity={line.available}
                  onRemove={() => remove(line.offerId)}
                />
              )}
              {line.gone && (
                <div className={styles.gone}>
                  <p>An offer in your cart is no longer sold.</p>
                  <Button variant="outline" onClick={() => remove(line.offerId)}>
                    Remove
                  </Button>
                </div>
              )}
              {!line.offer && !line.gone && <Skeleton shape="block" height={120} />}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.panel} aria-labelledby="summary-title">
        <h2 className={styles.title} id="summary-title">
          Summary
        </h2>
        {/* Enabled together with the checkout feature. */}
        <Button className={styles.checkout} disabled aria-describedby="checkout-note">
          Proceed to payment
        </Button>
        <p className={styles.note} id="checkout-note">
          Checkout isn't available yet. Your cart is saved in this browser.
        </p>
        <div className={styles.total}>
          <span>
            Total <span className={styles.count}>{loading ? '' : `(${count} ${count === 1 ? 'item' : 'items'})`}</span>
          </span>
          {loading ? <Skeleton shape="text" width={100} /> : <strong>{formatPrice(totalCents)}</strong>}
        </div>
      </section>
    </main>
  )
}

export default CartPage
