import { Link } from 'react-router'
import type { ProductSummary } from '../../api/products'
import { useFormatPrice } from '../../settings/settingsStore'
import { discountPercent } from '../../utils/money'
import RegionLabel from './RegionLabel'
import PlatformLogo from '../ui/PlatformLogo'
import styles from './ProductCard.module.scss'

type ProductCardProps = {
  // Without a price, the product is sold out.
  product: Omit<ProductSummary, 'priceCents'> & { priceCents: number | null }
}

// A product as Eneba's cards show it: cover, platform badge, name, region and
// the lowest price, with the discount against the reference price.
function ProductCard({ product }: ProductCardProps) {
  const formatPrice = useFormatPrice()
  const discount = product.priceCents === null ? null : discountPercent(product.priceCents, product.msrpCents)

  return (
    <article className={styles.card}>
      <Link className={styles.link} to={`/products/${product.slug}`}>
        <div className={styles.cover}>
          <img className={styles.coverImage} src={product.imageUrl} alt="" loading="lazy" />
          <span className={`${styles.badge} ${styles.platform}`}>
            <PlatformLogo platform={product.platform} size={16} />
            {product.platformLabel}
          </span>
        </div>
        <div className={styles.body}>
          <h3 className={styles.name}>{product.name}</h3>
          <RegionLabel region={product.region} label={product.regionLabel} />
          <div className={styles.price}>
            {product.priceCents === null ? (
              <span className={styles.from}>Out of stock</span>
            ) : (
              <>
                <span className={styles.from}>
                  From
                  {discount !== null && product.msrpCents !== null && (
                    <>
                      {' '}
                      <s>{formatPrice(product.msrpCents)}</s> <span className={styles.discount}>-{discount}%</span>
                    </>
                  )}
                </span>
                <span className={styles.amount}>{formatPrice(product.priceCents)}</span>
              </>
            )}
          </div>
        </div>
      </Link>
    </article>
  )
}

export default ProductCard
