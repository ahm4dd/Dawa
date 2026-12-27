import { Button } from '@mantine/core'
import { Link } from '@tanstack/react-router'

import { Documents } from '@/components/account/documents'
import { ErrorNotice } from '@/components/error-notice'
import { Frame } from '@/components/frame'
import { Icon } from '@/components/icon'
import { LanguageMenu } from '@/components/language-menu'
import { Page } from '@/components/page'
import { useSignIn } from '@/hooks/use-account'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

export function SignInPage(): ReactNode {
  const { t } = useTexts()
  const signIn = useSignIn()
  return (
    <Frame>
      <Page title={t('app.name')} aside={<LanguageMenu />}>
        <h2 className="question">{t('signIn.title')}</h2>
        <p className="lead">{t('signIn.text')}</p>
        <ErrorNotice error={signIn.error} />
        <Button size="xl" loading={signIn.isPending} onClick={() => signIn.mutate()}>
          {t('signIn.start')}
        </Button>
        <div className="rows">
          <Link to="/join" className="row">
            <span className="row__label">{t('signIn.invited')}</span>
            <Icon name="next" size={20} />
          </Link>
        </div>
        <Documents />
        <Link to="/sources" className="quiet-link">
          {t('sources.title')}
        </Link>
        <p className="soft">{t('signIn.lost')}</p>
      </Page>
    </Frame>
  )
}
