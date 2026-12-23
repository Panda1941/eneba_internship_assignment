import type { PaymentMethod } from '../../api/checkout'
import PaymentLogo from './PaymentLogo'
import styles from './PaymentMethods.module.scss'

type PaymentMethodsProps = {
  methods: PaymentMethod[]
  selected: string
  onSelect: (id: string) => void
}

function PaymentMethods({ methods, selected, onSelect }: PaymentMethodsProps) {
  return (
    <fieldset className={styles.methods}>
      <legend className="visually-hidden">Payment method</legend>
      {methods.map(({ id, name, description, testHint }) => (
        <label key={id} className={styles.method}>
          <span className={styles.logo}>
            <PaymentLogo method={id} name={name} />
          </span>
          <span className={styles.text}>
            <strong>{name}</strong>
            <span className={styles.description}>{description}</span>
          </span>
          <input
            type="radio"
            name="payment-method"
            value={id}
            checked={id === selected}
            onChange={() => onSelect(id)}
          />
          {id === selected && <span className={styles.hint}>{testHint}</span>}
        </label>
      ))}
    </fieldset>
  )
}

export default PaymentMethods
