import { getJson } from './client'

// The homepage is a list of blocks from GET /api/home. Each block names the
// endpoint (`source`) its own content comes from.
export type HomeBlock =
  | { id: string; kind: 'banner'; source: string }
  | { id: string; kind: 'categories'; source: string }
  | { id: string; kind: 'product-rail'; title: string; source: string; linkUrl?: string }

export type Banner = {
  id: number
  title: string
  imageUrl: string
  imageNarrowUrl: string
  linkUrl: string
}

export type Category = {
  kind: 'type' | 'platform'
  value: string
  label: string
  productCount: number
}

export async function getHomeLayout(signal?: AbortSignal): Promise<HomeBlock[]> {
  return (await getJson<{ blocks: HomeBlock[] }>('/api/home', signal)).blocks
}

export async function getBanners(source: string, signal?: AbortSignal): Promise<Banner[]> {
  return (await getJson<{ banners: Banner[] }>(source, signal)).banners
}

export async function getCategories(source: string, signal?: AbortSignal): Promise<Category[]> {
  return (await getJson<{ categories: Category[] }>(source, signal)).categories
}
