import { useEffect } from 'react'

const SITE_NAME = 'Eneba marketplace'

export function useDocumentTitle(page?: string) {
  useEffect(() => {
    document.title = page ? `${page} | ${SITE_NAME}` : SITE_NAME
  }, [page])
}
