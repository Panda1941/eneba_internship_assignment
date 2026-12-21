import { Link } from 'react-router'
import logoUrl from '../../assets/eneba-logo.svg'
import styles from './CheckoutHeader.module.scss'

const steps = ['Cart', 'Payment', 'Get your key']
// Only the cart exists so far; the payment page will pass its own step.
const CURRENT_STEP = 0

function CheckoutHeader() {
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
              className={[styles.step, index === CURRENT_STEP && styles.current].filter(Boolean).join(' ')}
              aria-current={index === CURRENT_STEP ? 'step' : undefined}
            >
              <span className={styles.number} aria-hidden="true">
                {index + 1}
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
