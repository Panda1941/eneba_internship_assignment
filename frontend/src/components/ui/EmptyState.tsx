import { ButtonLink } from './Button'
import styles from './EmptyState.module.scss'

type EmptyStateProps = {
  title: string
  message: string
}

// A page with nothing to show: says why and leads back to the homepage.
function EmptyState({ title, message }: EmptyStateProps) {
  return (
    <main className={styles.empty}>
      <h1>{title}</h1>
      <p>{message}</p>
      <ButtonLink to="/">Browse games</ButtonLink>
    </main>
  )
}

export default EmptyState
