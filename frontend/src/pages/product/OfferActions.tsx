import { useNavigate } from 'react-router'
import type { Offer } from '../../api/products'
import { addToCart, useCart } from '../../cart/cartStore'
import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'

type OfferActionsProps = {
  offer: Offer
  buyVariant?: 'primary' | 'outline'
}

// "Buy now" and the cart button for one seller's offer. Once the offer is in
// the cart, the cart button shows that and opens the cart instead.
function OfferActions({ offer, buyVariant = 'outline' }: OfferActionsProps) {
  const navigate = useNavigate()
  const inCart = useCart().some((line) => line.offerId === offer.id)
  const cartLabel = inCart
    ? `Offer from ${offer.seller.name} is in your cart, view cart`
    : `Add offer from ${offer.seller.name} to cart`

  function openCart() {
    void navigate('/cart')
  }

  return (
    <>
      <Button
        variant={buyVariant}
        aria-label={`Buy now from ${offer.seller.name}`}
        onClick={() => {
          addToCart(offer.id)
          openCart()
        }}
      >
        Buy now
      </Button>
      <Button
        variant="outline"
        aria-label={cartLabel}
        title={inCart ? 'In your cart' : 'Add to cart'}
        onClick={() => (inCart ? openCart() : addToCart(offer.id))}
      >
        <Icon name={inCart ? 'check' : 'plus'} size={16} />
        <Icon name="cart" size={20} />
      </Button>
    </>
  )
}

export default OfferActions
