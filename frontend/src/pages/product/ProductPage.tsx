import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { getProduct, type ProductDetail } from '../../api/products'
import ProductRail from '../../components/product/ProductRail'
import BlockError from '../../components/ui/BlockError'
import EmptyState from '../../components/ui/EmptyState'
import Icon from '../../components/ui/Icon'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useRequest } from '../../hooks/useRequest'
import BuyBox from './BuyBox'
import Gallery from './Gallery'
import OfferList from './OfferList'
import ProductFacts from './ProductFacts'
import ProductInfo, { type InfoTab } from './ProductInfo'
import styles from './ProductPage.module.scss'
import ProductPageSkeleton from './ProductPageSkeleton'
import WishlistButton from './WishlistButton'

function ProductPage() {
  const { slug = '' } = useParams()
  // The key gives each product a fresh page, so moving between related
  // products never shows the previous one's details while loading.
  return <ProductLoader key={slug} slug={slug} />
}

function ProductLoader({ slug }: { slug: string }) {
  const { state, retry } = useRequest((signal) => getProduct(slug, signal), slug)
  const missing = state.status === 'error' && state.error instanceof ApiError && state.error.status === 404
  useDocumentTitle(state.status === 'success' ? state.data.name : missing ? 'Product not found' : 'Product')

  if (state.status === 'loading') return <ProductPageSkeleton />
  if (missing) return <EmptyState icon="search" title="Product not found" message="This product doesn't exist or is no longer sold." />
  if (state.status === 'error') {
    return (
      <main>
        <BlockError message="Couldn't load this product." onRetry={retry} />
      </main>
    )
  }
  return <ProductView product={state.data} />
}

function ProductView({ product }: { product: ProductDetail }) {
  const [tab, setTab] = useState<InfoTab>('description')
  const infoRef = useRef<HTMLElement>(null)

  function showActivationGuide() {
    setTab('activation')
    infoRef.current?.scrollIntoView()
    infoRef.current?.focus({ preventScroll: true })
  }

  return (
    <main className={styles.wide}>
      <div className={styles.page}>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <ol>
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <Icon name="chevron-right" size={12} />
              <Link to={`/store?type=${encodeURIComponent(product.type)}`}>{product.typeLabel}</Link>
            </li>
            <li>
              <Icon name="chevron-right" size={12} />
              <span aria-current="page">{product.name}</span>
            </li>
          </ol>
        </nav>

        <div className={styles.columns}>
          <section className={styles.intro} aria-label="Product">
            <img className={styles.cover} src={product.imageUrl} alt="" />
            <div className={styles.summary}>
              <div className={styles.heading}>
                <h1 className={styles.name}>{product.name}</h1>
                <WishlistButton slug={product.slug} />
              </div>
              <ProductFacts product={product} onShowActivation={showActivationGuide} />
            </div>
          </section>

          <aside className={styles.buy} aria-label="Buy">
            <BuyBox product={product} />
          </aside>

          <div className={styles.details}>
            {product.screenshots.length > 0 && <Gallery name={product.name} screenshots={product.screenshots} />}
            {product.activation.notice && (
              <div className={styles.notice}>
                <Icon name="info" />
                <p>
                  <strong>Important notice</strong>
                  {product.activation.notice}
                </p>
              </div>
            )}
            {product.offers.length > 0 && <OfferList offers={product.offers} msrpCents={product.msrpCents} />}
            <ProductInfo ref={infoRef} product={product} tab={tab} onTabChange={setTab} />
          </div>
        </div>
      </div>

      <ProductRail title="You might also like" source={`/api/products/${product.slug}/related`} shaded />
    </main>
  )
}

export default ProductPage
