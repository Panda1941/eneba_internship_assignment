import { cartCount, removeFromCart, useCart, type CartLine } from '../../cart/cartStore'
import { useCartLines } from '../../cart/useCartLines'
import HeaderPopover from '../layout/HeaderPopover'
import BlockError from '../ui/BlockError'
import { ButtonLink } from '../ui/Button'
import Icon from '../ui/Icon'
import CartLines from './CartLines'
import styles from './CartPopover.module.scss'
import CartTotal from './CartTotal'

// The header's cart button with its count, opening a summary of the cart.
function CartPopover() {
  const cart = useCart()
  const count = cartCount(cart)

  return (
    <HeaderPopover
      label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}
      title="My cart"
      trigger={
        <>
          <Icon name="cart" size={26} />
          {count > 0 && <span className={styles.badge}>{count}</span>}
        </>
      }
    >
      {cart.length === 0 ? <p className={styles.empty}>Your cart is empty.</p> : <CartSummary cart={cart} />}
    </HeaderPopover>
  )
}

function CartSummary({ cart }: { cart: CartLine[] }) {
  const { lines, count, totalCents, loading, failed, retry } = useCartLines(cart)

  function remove(offerId: number) {
    // The remove button is about to go; keep keyboard focus inside the dialog.
    document.activeElement?.closest('dialog')?.focus()
    removeFromCart(offerId)
  }

  if (failed) return <BlockError message="Couldn't load your cart." onRetry={retry} />
  return (
    <>
      <div className={styles.lines}>
        <CartLines lines={lines} onRemove={remove} compact />
      </div>
      <CartTotal count={count} totalCents={totalCents} loading={loading} />
      <div className={styles.actions}>
        <ButtonLink to="/cart" variant="outline">
          View cart
        </ButtonLink>
        {count > 0 && <ButtonLink to="/checkout">Checkout now</ButtonLink>}
      </div>
    </>
  )
}

export default CartPopover
