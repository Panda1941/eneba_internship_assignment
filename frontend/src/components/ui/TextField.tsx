import { useId, type ComponentProps, type ReactNode } from 'react'
import styles from './TextField.module.scss'

type TextFieldProps = Omit<ComponentProps<'input'>, 'id' | 'placeholder' | 'className'> & {
  label: string
  error?: string
  hint?: string
  // A control inside the field's right edge, such as "Show" for a password.
  action?: ReactNode
}

// Eneba's dark input. The label sits where a placeholder would and moves up
// once the field is focused or filled.
function TextField({ label, error, hint, action, ...inputProps }: TextFieldProps) {
  const id = useId()
  const note = error ?? hint
  return (
    <div>
      <div className={[styles.field, error && styles.invalid].filter(Boolean).join(' ')}>
        <div className={styles.control}>
          {/* The blank placeholder lets CSS tell an empty input from a filled one. */}
          <input
            {...inputProps}
            id={id}
            placeholder=" "
            aria-invalid={error ? true : undefined}
            aria-describedby={note ? `${id}-note` : undefined}
          />
          <label htmlFor={id}>{label}</label>
        </div>
        {action}
      </div>
      {note && (
        <p id={`${id}-note`} className={error ? styles.error : styles.hint}>
          {note}
        </p>
      )}
    </div>
  )
}

export default TextField
