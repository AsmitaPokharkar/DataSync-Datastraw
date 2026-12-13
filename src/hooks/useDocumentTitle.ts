import { useEffect } from 'react'

/** Synchronizes the browser document title for the active DataSync view. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} | DataSync`
  }, [title])
}
