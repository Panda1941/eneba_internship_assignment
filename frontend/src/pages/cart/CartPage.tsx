import { useRef } from 'react'
import { removeFromCart, useCart, type CartLine } from '../../cart/cartStore'
import { useCartLines } from '../../cart/useCartLines'
import CartLines from '../../components/cart/CartLines'
import CartTotal from '../../components/cart/CartTotal'
import OpenOrderNotice from '../../components/cart/OpenOrderNotice'
import BlockError from '../../components/ui/BlockError'
import Button, { ButtonLink } from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import styles from './CartPage.module.scss'

function CartPage() {
  useDocumentTitle('Cart')
  const cart = useCart()

  return (
    <>
      <OpenOrderNotice />
      {cart.length === 0 ? (
        <EmptyState icon="cart" title="Your cart is empty" message="Pick a game, compare its sellers and add the offer you like." />
      ) : (
        <FilledCart cart={cart} />
      )}
    </>
  )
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
        {count > 0 ? (
          <ButtonLink to="/checkout" className={styles.checkout}>
            Proceed to payment
          </ButtonLink>
        ) : (
          <Button className={styles.checkout} disabled>
            Proceed to payment
          </Button>
        )}
        <CartTotal count={count} totalCents={totalCents} loading={loading} />
        <p className={styles.note}>Your cart doesn't hold keys. We hold them for you once you continue to payment.</p>
      </section>
    </main>
  )
}

export default CartPage
