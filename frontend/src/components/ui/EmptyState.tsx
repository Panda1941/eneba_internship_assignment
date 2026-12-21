import { ButtonLink } from './Button'
import Icon, { type IconName } from './Icon'
import styles from './EmptyState.module.scss'

type EmptyStateProps = {
  icon: IconName
  title: string
  message: string
}

// A page with nothing to show: says why and leads back to the homepage.
function EmptyState({ icon, title, message }: EmptyStateProps) {
  return (
    <main className={styles.empty}>
      <Icon name={icon} size={64} />
      <h1>{title}</h1>
      <p>{message}</p>
      <ButtonLink to="/">Browse games</ButtonLink>
    </main>
  )
}

export default EmptyState
