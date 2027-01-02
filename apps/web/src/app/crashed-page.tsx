import { Button } from '@mantine/core'
import { useState, useSyncExternalStore } from 'react'

import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

const isOnline = (): boolean => navigator.onLine
const followNetwork = (listener: () => void): (() => void) => {
  addEventListener('online', listener)
  addEventListener('offline', listener)
  return () => {
    removeEventListener('online', listener)
    removeEventListener('offline', listener)
  }
}

/**
 * Instead of a page that could not be loaded or shown. It uses little of our own, because that may
 * be what is broken. What exactly went wrong is for the console, not for the person (NFR-USE-04).
 */
export function CrashedPage(): ReactNode {
  const { t } = useTexts()
  const online = useSyncExternalStore(followNetwork, isOnline)
  const [wasOffline, setWasOffline] = useState(false)
  if (!online && !wasOffline) setWasOffline(true)
  const problem = wasOffline ? 'crash.back' : 'crash.text'
  return (
    <main className="page">
      <h1>{t('crash.title')}</h1>
      <p className="lead" role="alert">
        {t(online ? problem : 'crash.offline')}
      </p>
      {/* Without a connection, the browser would replace Dawa with a page of its own. */}
      {online ? (
        <>
          <Button size="xl" onClick={() => location.reload()}>
            {t('crash.again')}
          </Button>
          {/* Loads everything anew, unlike a link of the router. */}
          <a href="/" className="quiet-link">
            {t('crash.start')}
          </a>
        </>
      ) : null}
    </main>
  )
}

/** The same where nothing is left around the page. */
export function CrashedApp(): ReactNode {
  return (
    <div className="frame" data-layout="phone">
      <CrashedPage />
    </div>
  )
}
