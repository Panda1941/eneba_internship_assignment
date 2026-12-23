import { Link } from 'react-router'
import logoUrl from '../../assets/eneba-logo.svg'
import Icon from '../ui/Icon'
import styles from './CheckoutHeader.module.scss'

const steps = ['Cart', 'Payment', 'Get your key']

export type CheckoutStep = 0 | 1 | 2

function CheckoutHeader({ current }: { current: CheckoutStep }) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.logo}>
          <img src={logoUrl} alt="Eneba home" />
        </Link>
        <ol className={styles.steps} aria-label="Purchase steps">
          {steps.map((step, index) => (
            <li
              key={step}
              className={[styles.step, index === current && styles.current, index < current && styles.done].filter(Boolean).join(' ')}
              aria-current={index === current ? 'step' : undefined}
            >
              <span className={styles.number} aria-hidden="true">
                {index < current ? <Icon name="check" size={14} /> : index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </header>
  )
}

export default CheckoutHeader
