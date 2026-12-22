import type { ReactNode } from 'react'
import type { ProductDetail } from '../../api/products'
import Icon from '../../components/ui/Icon'
import PlatformLogo from '../../components/ui/PlatformLogo'
import { useActivates, useSettings } from '../../settings/settingsStore'
import styles from './ProductFacts.module.scss'

const ICON_SIZE = 36

type ProductFactsProps = {
  product: ProductDetail
  onShowActivation: () => void
}

// What a buyer checks before picking an offer: where the key works, on which
// platform, and how it arrives.
function ProductFacts({ product, onShowActivation }: ProductFactsProps) {
  const { country } = useSettings()
  const activates = useActivates(product.region)
  const works = activates ?? product.region === 'global'

  return (
    <ul className={styles.facts}>
      {/* A region lock is the costliest thing to miss, so it is not green
          unless the key is known to work in the visitor's country. */}
      <Fact
        icon={<Icon name={works ? 'circle-check' : 'circle-alert'} size={ICON_SIZE} />}
        title={product.regionLabel}
        tone={works ? 'good' : 'warn'}
      >
        {product.activation.regionNote}
        {activates !== null && product.region !== 'global' && (
          <p>{activates ? `Works in your country (${country?.name})` : `Doesn't work in your country (${country?.name})`}</p>
        )}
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
