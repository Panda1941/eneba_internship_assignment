import Button from '../../components/ui/Button'
import Icon from '../../components/ui/Icon'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import styles from './ErrorPage.module.scss'

// Shown when a page crashes. It has no header or footer, because the crash may
// have come from them, and its link reloads the app to clear whatever broke.
function ErrorPage() {
  useDocumentTitle('Something went wrong')

  return (
    <main className={styles.page}>
      <Icon name="circle-alert" size={64} />
      <h1>Something went wrong</h1>
      <p>This page hit an unexpected error. Your cart and orders are safe.</p>
      <Button onClick={() => window.location.reload()}>Reload the page</Button>
      <a className={styles.home} href="/">
        Go to the homepage
      </a>
    </main>
  )
}

export default ErrorPage
