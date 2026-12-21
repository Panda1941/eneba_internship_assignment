import { useRef } from 'react'
import { removeFromCart, useCart, type CartLine } from '../../cart/cartStore'
import { useCartLines } from '../../cart/useCartLines'
import CartLines from '../../components/cart/CartLines'
import CartTotal from '../../components/cart/CartTotal'
import BlockError from '../../components/ui/BlockError'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import styles from './CartPage.module.scss'

function CartPage() {
  useDocumentTitle('Cart')
  const cart = useCart()

  if (cart.length === 0) {
    return <EmptyState icon="cart" title="Your cart is empty" message="Pick a game, compare its sellers and add the offer you like." />
  }
  return <FilledCart cart={cart} />
}

function FilledCart({ cart }: { cart: CartLine[] }) {
  const { lines, count, totalCents, loading, failed, retry } = useCartLines(cart)
  const titleRef = useRef<HTMLHeadingElement>(null)

  function remove(offerId: number) {
    removeFromCart(offerId)
    // The remove button is gone now, so keyboard focus goes to the heading.
    titleRef.current?.focus()
  }

  if (failed) {
    return (
      <main>
        <BlockError message="Couldn't load your cart." onRetry={retry} />
      </main>
    )
  }

  return (
    <main className={styles.page}>
      <section className={styles.panel} aria-labelledby="cart-title" aria-busy={loading}>
        <h1 className={styles.title} id="cart-title" ref={titleRef} tabIndex={-1}>
          My cart
        </h1>
        <CartLines lines={lines} onRemove={remove} />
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
        <CartTotal count={count} totalCents={totalCents} loading={loading} />
      </section>
    </main>
  )
}

export default CartPage
