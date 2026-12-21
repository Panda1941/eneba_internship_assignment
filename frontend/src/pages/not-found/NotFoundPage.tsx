import EmptyState from '../../components/ui/EmptyState'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

function NotFoundPage() {
  useDocumentTitle('Page not found')
  return <EmptyState icon="search" title="Page not found" message="This page doesn't exist, or hasn't been built yet." />
}

export default NotFoundPage
