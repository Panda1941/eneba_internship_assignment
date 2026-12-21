import type { ReactNode } from 'react'
import type { ProductDetail } from '../../api/products'
import Icon from '../../components/ui/Icon'
import PlatformLogo from '../../components/ui/PlatformLogo'
import styles from './ProductFacts.module.scss'

const ICON_SIZE = 36

type ProductFactsProps = {
  product: ProductDetail
  onShowActivation: () => void
}

// What a buyer checks before picking an offer: where the key works, on which
// platform, and how it arrives.
function ProductFacts({ product, onShowActivation }: ProductFactsProps) {
  return (
    <ul className={styles.facts}>
      {/* A region lock is the costliest thing to miss, so it is not green. */}
      <Fact
        icon={<Icon name={product.region === 'global' ? 'circle-check' : 'circle-alert'} size={ICON_SIZE} />}
        title={product.regionLabel}
        tone={product.region === 'global' ? 'good' : 'warn'}
      >
        {product.activation.regionNote}
      </Fact>
      <Fact icon={<PlatformLogo platform={product.platform} size={ICON_SIZE} colored />} title={product.platformLabel}>
        <button type="button" className={styles.link} onClick={onShowActivation}>
          See how to activate
        </button>
      </Fact>
      <Fact icon={<Icon name="key" size={ICON_SIZE} />} title="Digital key">
        You get a code, not a disc
      </Fact>
      <Fact icon={<Icon name="instant-delivery" size={ICON_SIZE} />} title="Instant delivery">
        The key appears right after payment
      </Fact>
    </ul>
  )
}

function Fact({ icon, title, tone, children }: {
  icon: ReactNode
  title: string
  tone?: 'good' | 'warn'
  children: ReactNode
}) {
  return (
    <li className={[styles.fact, tone && styles[tone]].filter(Boolean).join(' ')}>
      {icon}
      <div>
        <p className={styles.title}>{title}</p>
        <div className={styles.text}>{children}</div>
      </div>
    </li>
  )
}

export default ProductFacts
