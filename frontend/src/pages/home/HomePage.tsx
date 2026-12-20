import { getHomeLayout, type HomeBlock } from '../../api/home'
import BlockError from '../../components/ui/BlockError'
import { useRequest } from '../../hooks/useRequest'
import BannerBlock, { BannerSkeleton } from './blocks/BannerBlock'
import CategoriesBlock, { CategoriesSkeleton } from './blocks/CategoriesBlock'
import ProductRailBlock, { ProductRailSkeleton } from './blocks/ProductRailBlock'
import styles from './HomePage.module.scss'

// The homepage renders the blocks GET /api/home lists, in its order. Each
// block then loads its own content from the endpoint the layout names.
function renderBlock(block: HomeBlock) {
  switch (block.kind) {
    case 'banner':
      return <BannerBlock key={block.id} source={block.source} />
    case 'categories':
      return <CategoriesBlock key={block.id} source={block.source} />
    case 'product-rail':
      return <ProductRailBlock key={block.id} title={block.title} source={block.source} linkUrl={block.linkUrl} />
    default:
      // A block kind this build doesn't know yet is skipped, not a crash.
      return null
  }
}

function HomePage() {
  const { state, retry } = useRequest(getHomeLayout, 'home')

  return (
    <main className={styles.page}>
      {state.status === 'loading' && (
        <>
          <BannerSkeleton />
          <CategoriesSkeleton />
          <ProductRailSkeleton />
          <ProductRailSkeleton />
          <ProductRailSkeleton />
        </>
      )}
      {state.status === 'error' && <BlockError message="Couldn't load the homepage." onRetry={retry} />}
      {state.status === 'success' && state.data.map(renderBlock)}
    </main>
  )
}

export default HomePage
