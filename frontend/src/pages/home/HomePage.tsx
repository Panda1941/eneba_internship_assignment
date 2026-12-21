import { getHomeLayout, type HomeBlock } from '../../api/home'
import ProductRail, { ProductRailSkeleton } from '../../components/product/ProductRail'
import BlockError from '../../components/ui/BlockError'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useRequest } from '../../hooks/useRequest'
import BannerBlock, { BannerSkeleton } from './blocks/BannerBlock'
import CategoriesBlock, { CategoriesSkeleton } from './blocks/CategoriesBlock'
import styles from './HomePage.module.scss'

// The homepage renders the blocks GET /api/home lists, in its order. Each
// block then loads its own content from the endpoint the layout names.
// Product rails sit on full-width bands that alternate between the page color
// and a darker one (light, dark, light), as on eneba.com, so each row reads as its own section.
function renderBlock(block: HomeBlock, railIndex: number) {
  switch (block.kind) {
    case 'banner':
      return <BannerBlock key={block.id} source={block.source} />
    case 'categories':
      return <CategoriesBlock key={block.id} source={block.source} />
    case 'product-rail':
      return (
        <ProductRail
          key={block.id}
          title={block.title}
          source={block.source}
          linkUrl={block.linkUrl}
          shaded={railIndex % 2 === 1}
        />
      )
    default:
      // A block kind this build doesn't know yet is skipped, not a crash.
      return null
  }
}

function renderBlocks(blocks: HomeBlock[]) {
  let rails = 0
  return blocks.map((block) => renderBlock(block, block.kind === 'product-rail' ? rails++ : 0))
}

function HomePage() {
  useDocumentTitle()
  const { state, retry } = useRequest(getHomeLayout, 'home')

  return (
    <main className={styles.page}>
      {state.status === 'loading' && (
        <>
          <BannerSkeleton />
          <CategoriesSkeleton />
          <ProductRailSkeleton />
          <ProductRailSkeleton shaded />
          <ProductRailSkeleton />
        </>
      )}
      {state.status === 'error' && <BlockError message="Couldn't load the homepage." onRetry={retry} />}
      {state.status === 'success' && renderBlocks(state.data)}
    </main>
  )
}

export default HomePage
