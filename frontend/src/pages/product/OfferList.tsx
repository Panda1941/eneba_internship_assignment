import { useState } from 'react'
import type { Offer } from '../../api/products'
import Price from '../../components/product/Price'
import OfferActions from './OfferActions'
import styles from './OfferList.module.scss'
import SellerRating from './SellerRating'
import StockNote from '../../components/product/StockNote'

type Sort = 'price' | 'rating'

const sortOptions: { value: Sort; label: string }[] = [
  { value: 'price', label: 'Lowest price' },
  { value: 'rating', label: 'Best rated' },
]

type OfferListProps = {
  // Cheapest first, as the API sends them.
  offers: Offer[]
  msrpCents: number | null
}

// Every seller's offer side by side, so a buyer can weigh price against rating.
function OfferList({ offers, msrpCents }: OfferListProps) {
  const [sort, setSort] = useState<Sort>('price')
  const byRating = offers.toSorted((a, b) => b.seller.rating - a.seller.rating)
  const sorted = sort === 'price' ? offers : byRating
  const comparable = offers.length > 1

  return (
    <section id="offers" className={styles.offers} aria-labelledby="offers-title">
      <div className={styles.header}>
        <h2 className={styles.title} id="offers-title">
          {offers.length} {offers.length === 1 ? 'offer' : 'offers'}
        </h2>
        {comparable && (
          <div className={styles.sort} role="group" aria-label="Sort offers">
            {sortOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={sort === option.value}
                onClick={() => setSort(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <ul className={styles.list}>
        {sorted.map((offer) => (
          <li key={offer.id} className={styles.offer}>
            <span className={styles.avatar} aria-hidden="true">
              {offer.seller.name.charAt(0)}
            </span>
            <div className={styles.seller}>
              <p className={styles.sellerName}>
                {offer.seller.name}
                {comparable && offer === offers[0] && <span className={styles.badge}>Best price</span>}
                {comparable && offer === byRating[0] && <span className={styles.badge}>Best rated</span>}
              </p>
              <SellerRating rating={offer.seller.rating} />
              <StockNote stock={offer.stock} />
            </div>
            <div className={styles.price}>
              <Price priceCents={offer.priceCents} msrpCents={msrpCents} />
            </div>
            <div className={styles.actions}>
              <OfferActions offer={offer} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default OfferList
