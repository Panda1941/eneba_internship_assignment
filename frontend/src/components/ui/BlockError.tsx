import styles from './BlockError.module.scss'

type BlockErrorProps = {
  message: string
  onRetry: () => void
}

// Stands in for a block whose content failed to load, so one failing request
// never takes the rest of the page down with it.
function BlockError({ message, onRetry }: BlockErrorProps) {
  return (
    <div className={styles.error} role="alert">
      <p>{message}</p>
      <button type="button" className={styles.retry} onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}

export default BlockError
