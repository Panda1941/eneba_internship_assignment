import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { getPaymentMethods, startCheckout, type PaymentMethod } from '../../api/checkout'
import { ApiError } from '../../api/client'
import { cancelOrder, confirmOrder } from '../../api/orders'
import { withToken } from '../../auth/authStore'
import { removeFromCart, useCart, type CartLine } from '../../cart/cartStore'
import { openCheckout, rememberCheckout, settleCheckout } from '../../cart/openCheckout'
import { useCartLines } from '../../cart/useCartLines'
import CartLines from '../../components/cart/CartLines'
import CartTotal from '../../components/cart/CartTotal'
import OpenOrderNotice from '../../components/cart/OpenOrderNotice'
import BlockError from '../../components/ui/BlockError'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Skeleton from '../../components/ui/Skeleton'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useRequest } from '../../hooks/useRequest'
import styles from './CheckoutPage.module.scss'
import PaymentMethods from './PaymentMethods'

function CheckoutPage() {
  useDocumentTitle('Checkout')
  const cart = useCart()
  const [params] = useSearchParams()
  const cancelled = params.get('cancelled')
  const [failures, setFailures] = useState(0)

  if (cancelled) return <CancelledPayment orderId={cancelled} />
  return (
    <>
      {/* A refused checkout can mean the last order was just paid or cancelled, so look again. */}
      <OpenOrderNotice key={failures} />
      {cart.length === 0 ? (
        <EmptyState icon="cart" title="Your cart is empty" message="Add an offer to your cart before paying." />
      ) : (
        <Checkout cart={cart} onRefused={() => setFailures((n) => n + 1)} />
      )}
    </>
  )
}

// The buyer came back from the payment page without paying. Their keys go back
// on sale before the cart loads, or it could call the last key sold out.
function CancelledPayment({ orderId }: { orderId: string }) {
  const navigate = useNavigate()

  useEffect(() => {
    let left = false
    withToken((token) => cancelOrder(orderId, token)).then(
      (order) => {
        if (left) return
        settleCheckout(order)
        const next = order.status === 'paid' ? `/checkout/success?order=${order.id}` : '/checkout'
        void navigate(next, { replace: true })
      },
      () => {
        // OpenOrderNotice then points to the order, which can be cancelled there.
        if (!left) void navigate('/checkout', { replace: true })
      },
    )
    return () => {
      left = true
    }
  }, [orderId, navigate])

  return <CheckoutSkeleton />
}

type CheckoutProps = {
  cart: CartLine[]
  onRefused: () => void
}

function Checkout({ cart, onRefused }: CheckoutProps) {
  const methods = useRequest(getPaymentMethods, 'methods')
  const { state } = methods

  if (state.status === 'loading') return <CheckoutSkeleton />
  if (state.status === 'error') {
    return (
      <main>
        <BlockError message="Couldn't load the payment methods." onRetry={methods.retry} />
      </main>
    )
  }
  return <CheckoutForm cart={cart} methods={state.data} onRefused={onRefused} />
}

function CheckoutForm({ cart, methods, onRefused }: CheckoutProps & { methods: PaymentMethod[] }) {
  const { lines, count, totalCents, loading, failed, retry } = useCartLines(cart)
  const [method, setMethod] = useState(methods[0]?.id ?? '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // The browser's back button can restore this page as it was left, with the
  // button still busy. The address is the cancel address by then, so reload.
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  async function pay() {
    if (submitting || loading) return
    setError('')
    setSubmitting(true)
    try {
      // This tab may have been open while the same cart was paid for in another.
      const last = openCheckout()
      if (last) {
        const order = await withToken((token) => confirmOrder(last, token)).catch(() => null)
        if (order?.status === 'paid') {
          setSubmitting(false)
          onRefused()
          return
        }
      }
      const items = lines
        .filter((line) => line.available > 0)
        .map((line) => ({ offerId: line.offerId, quantity: line.available }))
      const { orderId, paymentUrl } = await withToken((token) => startCheckout({ items, method, totalCents }, token))
      rememberCheckout(orderId)
      // Going back from the payment page then lands on the cancel address. This
      // skips the router on purpose: it would cancel the order right now.
      window.history.replaceState(window.history.state, '', `/checkout?cancelled=${orderId}`)
      window.location.assign(paymentUrl)
    } catch (failure) {
      setSubmitting(false)
      const reason = failure instanceof ApiError ? failure.reason : undefined
      setError(reason ?? "Couldn't reach the server. Check your connection and try again.")
      // The usual reason is a changed price or stock, so show the current ones.
      retry()
      onRefused()
    }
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
      <h1 className="visually-hidden">Checkout</h1>
      <PaymentMethods methods={methods} selected={method} onSelect={setMethod} />

      {/* While the order is being placed the cart must not change under it. */}
      <section className={styles.summary} aria-label="Order summary" aria-busy={loading} inert={submitting}>
        <div className={styles.lines}>
          <CartLines lines={lines} onRemove={removeFromCart} compact />
        </div>
        <CartTotal count={count} totalCents={totalCents} loading={loading} />
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <Button className={styles.pay} disabled={loading || submitting || count === 0} onClick={pay}>
          {submitting ? 'Opening the payment page…' : 'Continue'}
        </Button>
        <p className={styles.note}>
          You pay on Stripe's secure page, and your key appears right after. Your keys are held for 30 minutes once you continue.
        </p>
        <p className={styles.note}>
          <strong>This is a student demo in test mode.</strong> No real money moves and the keys are made up. Don't enter a
          real card.
        </p>
      </section>
    </main>
  )
}

function CheckoutSkeleton() {
  return (
    <main className={styles.page} aria-busy="true" aria-label="Loading checkout">
      <Skeleton shape="block" height={350} />
      <Skeleton shape="block" height={350} />
    </main>
  )
}

export default CheckoutPage
