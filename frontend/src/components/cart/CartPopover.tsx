import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { cartCount, removeFromCart, useCart, type CartLine } from '../../cart/cartStore'
import { useCartLines } from '../../cart/useCartLines'
import BlockError from '../ui/BlockError'
import { ButtonLink } from '../ui/Button'
import Icon from '../ui/Icon'
import CartLines from './CartLines'
import styles from './CartPopover.module.scss'
import CartTotal from './CartTotal'

// The popover's width, how far its right edge sits past the middle of the cart icon, and
// the least space it keeps to the window's edge.
const MAX_WIDTH = 360
const EDGE_OFFSET = 32
const MIN_MARGIN = 20

type Position = CSSProperties & Record<'--top' | '--right' | '--width' | '--arrow-right', string>

function positionUnder(button: HTMLElement): Position {
  const box = button.getBoundingClientRect()
  const pageWidth = document.documentElement.clientWidth
  const centerFromRight = pageWidth - (box.left + box.width / 2)
  const width = Math.min(MAX_WIDTH, pageWidth - 2 * MIN_MARGIN)
  // Lined up with the icon, but never past either side of the window.
  const right = Math.max(MIN_MARGIN, Math.min(centerFromRight - EDGE_OFFSET, pageWidth - MIN_MARGIN - width))
  return {
    '--top': `${box.bottom}px`,
    '--right': `${right}px`,
    '--width': `${width}px`,
    '--arrow-right': `${centerFromRight - right}px`,
  }
}

// The header's cart button with its count, opening a summary of the cart below
// it, as on eneba.com. A modal dialog handles Escape, focus and the backdrop.
function CartPopover() {
  const cart = useCart()
  const count = cartCount(cart)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  // null while closed, so the cart's offers load only when it opens.
  const [position, setPosition] = useState<Position | null>(null)
  const open = position !== null

  function place() {
    if (buttonRef.current) setPosition(positionUnder(buttonRef.current))
  }

  useEffect(() => {
    if (!open) return
    // The page can still scroll or resize behind the dialog and move the button.
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place)
    }
  }, [open])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}
        onClick={() => {
          place()
          dialogRef.current?.showModal()
        }}
      >
        <Icon name="cart" size={26} />
        {count > 0 && <span className={styles.badge}>{count}</span>}
      </button>

      <dialog
        ref={dialogRef}
        className={styles.popover}
        style={position ?? undefined}
        aria-label="My cart"
        onClose={() => setPosition(null)}
        onClick={(event) => {
          // Close on the backdrop, and when a link leads to another page.
          const target = event.target as Element
          if (target === event.currentTarget || target.closest('a')) event.currentTarget.close()
        }}
      >
        {open && (
          <div className={styles.panel}>
            <div className={styles.header}>
              <h2 className={styles.title}>My cart</h2>
              <button
                type="button"
                className={styles.close}
                aria-label="Close"
                onClick={() => dialogRef.current?.close()}
              >
                <Icon name="close" size={20} />
              </button>
            </div>
            {cart.length === 0 ? <p className={styles.empty}>Your cart is empty.</p> : <CartSummary cart={cart} />}
          </div>
        )}
      </dialog>
    </>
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
      <ButtonLink to="/cart" className={styles.view}>
        View cart
      </ButtonLink>
    </>
  )
}

export default CartPopover
