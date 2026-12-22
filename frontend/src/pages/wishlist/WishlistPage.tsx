import { useRef, useState } from 'react'
import { getWishlist, setWishlisted, type WishlistProduct } from '../../api/wishlist'
import { withToken } from '../../auth/authStore'
import ProductCard from '../../components/product/ProductCard'
import ProductCardPlaceholder from '../../components/product/ProductCardPlaceholder'
import BlockError from '../../components/ui/BlockError'
import EmptyState from '../../components/ui/EmptyState'
import Icon from '../../components/ui/Icon'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useRequest } from '../../hooks/useRequest'
import styles from './WishlistPage.module.scss'

const PLACEHOLDER_COUNT = 5

function WishlistPage() {
  useDocumentTitle('Wishlist')
  const { state, retry } = useRequest((signal) => withToken((token) => getWishlist(token, signal)), 'wishlist')

  if (state.status === 'success') return <LoadedWishlist initial={state.data} />
  return (
    <main className={styles.page} aria-busy={state.status === 'loading'}>
      <h1 className={styles.title}>Wishlist</h1>
      {state.status === 'error' ? (
        <BlockError message="Couldn't load your wishlist." onRetry={retry} />
      ) : (
        <ul className={styles.grid}>
          {Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => (
            <li key={index}>
              <ProductCardPlaceholder />
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

function LoadedWishlist({ initial }: { initial: WishlistProduct[] }) {
  const [products, setProducts] = useState(initial)
  const [search, setSearch] = useState('')
  const [failed, setFailed] = useState<WishlistProduct>()
  const titleRef = useRef<HTMLHeadingElement>(null)

  async function remove(product: WishlistProduct, button: HTMLButtonElement) {
    setFailed(undefined)
    try {
      await withToken((token) => setWishlisted(product.slug, false, token))
      // The remove button is about to go, so keyboard focus moves to the heading.
      if (document.activeElement === button) titleRef.current?.focus({ preventScroll: true })
      setProducts((current) => current.filter((other) => other.id !== product.id))
    } catch {
      setFailed(product)
    }
  }

  if (products.length === 0) {
    return <EmptyState icon="heart" title="Your wishlist is empty" message="Click the heart on a game's page and it will appear here." />
  }

  const words = normalize(search).split(/\s+/)
  const visible = products.filter((product) => words.every((word) => normalize(product.name).includes(word)))
  return (
    <main className={styles.page}>
      <h1 className={styles.title} ref={titleRef} tabIndex={-1}>
        Wishlist
      </h1>
      <div className={styles.columns}>
        <label className={styles.filter}>
          Product name
          <span className={styles.input}>
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
            <Icon name="search" size={20} />
          </span>
        </label>
        <section aria-label="Products">
          {failed && (
            <p className={styles.error} role="alert">
              Couldn't remove {failed.name}. Try again.
            </p>
          )}
          {visible.length === 0 && <p role="status">No product on your wishlist has that name.</p>}
          <ul className={styles.grid}>
            {visible.map((product) => (
              <li key={product.id} className={styles.item}>
                <ProductCard product={product} />
                <button
                  type="button"
                  className={styles.remove}
                  title="Remove from wishlist"
                  aria-label={`Remove ${product.name} from wishlist`}
                  onClick={(event) => remove(product, event.currentTarget)}
                >
                  <Icon name="heart-filled" size={20} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}

// Lets "baldurs" find "Baldur's" and "pokemon" find "Pokémon", as the store's search does.
function normalize(text: string) {
  return text.normalize('NFD').replace(/[\p{M}'’]/gu, '').toLowerCase()
}

export default WishlistPage
