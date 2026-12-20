// The homepage is a list of blocks. Later GET /api/home returns this list and
// each block's content comes from its own backend source. Until then the page
// renders this placeholder layout, with skeletons instead of content.

export type HomeBlock =
  | { id: string; kind: 'banner' }
  | { id: string; kind: 'categories' }
  | { id: string; kind: 'product-rail'; title: string }

export const placeholderHomeLayout: HomeBlock[] = [
  { id: 'banner', kind: 'banner' },
  { id: 'categories', kind: 'categories' },
  { id: 'best-sellers', kind: 'product-rail', title: 'Best sellers' },
  { id: 'deals', kind: 'product-rail', title: 'Deals' },
  { id: 'new-releases', kind: 'product-rail', title: 'New releases' },
]
