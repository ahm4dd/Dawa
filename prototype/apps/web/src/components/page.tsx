import { Link } from '@tanstack/react-router'

import { useTexts } from '@/lib/i18n'
import { useGlide } from '@/lib/use-glide'

import { Icon } from './icon'

import type { ReactNode } from 'react'

interface PageProps {
  readonly title: string
  /** Where the back button leads. */
  readonly back?: string
  /** A control beside the title. */
  readonly aside?: ReactNode
  readonly children: ReactNode
}

/** One screen: its title and its content. */
export function Page({ title, back, aside, children }: PageProps): ReactNode {
  const { t } = useTexts()
  const page = useGlide()
  return (
    <main ref={page} className="page">
      <header className="page__head">
        {back ? (
          <Link to={back} className="round round--plain" aria-label={t('app.back')}>
            <Icon name="back" />
          </Link>
        ) : null}
        <h1>{title}</h1>
        {aside}
      </header>
      {children}
    </main>
  )
}
