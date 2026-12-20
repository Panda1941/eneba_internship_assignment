import { useId } from 'react'
import { getProducts } from '../../../api/home'
import ProductCard from '../../../components/product/ProductCard'
import ProductCardPlaceholder from '../../../components/product/ProductCardPlaceholder'
import BlockError from '../../../components/ui/BlockError'
import Skeleton from '../../../components/ui/Skeleton'
import { useRequest } from '../../../hooks/useRequest'
import styles from './ProductRailBlock.module.scss'

const PLACEHOLDER_COUNT = 5

type ProductRailBlockProps = {
  title: string
  source: string
}

// A titled grid of product cards: best sellers, deals and the like.
function ProductRailBlock({ title, source }: ProductRailBlockProps) {
  const { state, retry } = useRequest((signal) => getProducts(source, signal), source)
  const titleId = useId()

  if (state.status === 'loading') return <ProductRailSkeleton title={title} />
  if (state.status === 'error') {
    return <BlockError message={`Couldn't load ${title.toLowerCase()}.`} onRetry={retry} />
  }
  // An empty rail says nothing useful, so it is left out.
  if (state.data.length === 0) return null

  return (
    <section className={styles.rail} aria-labelledby={titleId}>
      <h2 className={styles.title} id={titleId}>
        {title}
      </h2>
      <ul className={styles.grid}>
        {state.data.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  )
}

// The rail's shape while its products load. With no title yet (while the
// homepage layout itself loads), the heading is a skeleton too.
export function ProductRailSkeleton({ title }: { title?: string }) {
  return (
    <section className={styles.rail} aria-busy="true">
      {title ? (
        <h2 className={styles.title}>{title}</h2>
      ) : (
        <Skeleton shape="text" width={200} height={28} className={styles.title} />
      )}
      <p className="visually-hidden">Loading</p>
      <ul className={styles.grid}>
        {Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => (
          <li key={index}>
            <ProductCardPlaceholder />
          </li>
        ))}
      </ul>
    </section>
  )
}

export default ProductRailBlock
