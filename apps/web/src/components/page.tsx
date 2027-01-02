import { Link, useCanGoBack, useRouter } from '@tanstack/react-router'

import { useGlide } from '@/hooks/use-glide'
import { useTexts } from '@/lib/i18n'

import { Icon } from './icon'

import type { ReactNode } from 'react'

interface PageProps {
  readonly title: string
  /** Where the back button leads. */
  readonly back?: string
  /** Goes to the page before, at the place where it was left. `back` is for whoever has none. */
  readonly returns?: boolean
  /** A control beside the title. */
  readonly aside?: ReactNode
  readonly children: ReactNode
}

/** One screen: its title and its content. */
export function Page({ title, back, returns = false, aside, children }: PageProps): ReactNode {
  const { t } = useTexts()
  const page = useGlide()
  const { history } = useRouter()
  const canReturn = useCanGoBack() && returns
  return (
    <main ref={page} className="page">
      <header className="page__head">
        {back ? (
          <Link
            to={back}
            className="round round--plain"
            aria-label={t('app.back')}
            onClick={(event) => {
              if (!canReturn) return
              event.preventDefault()
              history.back()
            }}
          >
            <Icon name="back" />
          </Link>
        ) : null}
        <h1 tabIndex={-1}>{title}</h1>
        {aside}
      </header>
      {children}
    </main>
  )
}
