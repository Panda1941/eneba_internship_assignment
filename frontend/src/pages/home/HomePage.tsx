import BannerBlock from './blocks/BannerBlock'
import CategoriesBlock from './blocks/CategoriesBlock'
import ProductRailBlock from './blocks/ProductRailBlock'
import { placeholderHomeLayout, type HomeBlock } from './homeLayout'
import styles from './HomePage.module.scss'

function renderBlock(block: HomeBlock) {
  switch (block.kind) {
    case 'banner':
      return <BannerBlock key={block.id} />
    case 'categories':
      return <CategoriesBlock key={block.id} />
    case 'product-rail':
      return <ProductRailBlock key={block.id} title={block.title} />
  }
}

function HomePage() {
  return <main className={styles.page}>{placeholderHomeLayout.map(renderBlock)}</main>
}

export default HomePage
