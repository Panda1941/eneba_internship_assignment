import ProductCardPlaceholder from '../../../components/product/ProductCardPlaceholder'
import styles from './ProductRailBlock.module.scss'

const PLACEHOLDER_COUNT = 5

type ProductRailBlockProps = {
  title: string
}

// A titled row of product cards: best sellers, deals and the like.
function ProductRailBlock({ title }: ProductRailBlockProps) {
  return (
    <section className={styles.rail}>
      <h2 className={styles.title}>{title}</h2>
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
