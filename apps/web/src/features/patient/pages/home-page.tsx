import { Button, Loader } from '@mantine/core'
import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Notice } from '@/components/notice'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { CollectedRecalls } from '@/features/patient/components/collected-recalls'
import { Entry } from '@/features/patient/components/entry'
import { OwnList } from '@/features/patient/components/own-list'
import { RunningEntry } from '@/features/patient/components/running-entry'
import { useOwnActivity } from '@/features/patient/hooks/use-patient'
import { runningOf } from '@/features/patient/lib/running'
import { useNow } from '@/hooks/use-now'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** Enough to ask for the same again. All others are in the activity. */
const LAST_HERE = 2

/** What the patient has to do now, and the way to a new question. */
export function HomePage(): ReactNode {
  const { t } = useTexts()
  const { data, error, isPending } = useOwnActivity()
  const running = runningOf(data ?? [], useNow(), t)
  // Where not to go, or what nobody has, leaves only a new question.
  const isBusy = running.some(({ step }) => step !== 'stopped' && step !== 'none')
  const isIdle = data !== undefined && running.length === 0
  return (
    <Page title={t('home.title')}>
      {/* Above everything that somebody waits for (DR-12). */}
      <Notice role="none">{t('ask.emergency')}</Notice>
      <CollectedRecalls />
      <ErrorNotice error={error} />
      {/* Nothing below moves once it stands there. */}
      {isPending ? <Loader aria-label={t('app.loading')} /> : null}
      {/* First, so that nobody has to scroll for a code. A screen reader says only what is new. */}
      <div className="hint" role="status" aria-atomic="false">
        {running.length > 0 ? (
          <Section title={t('patient.now')}>
            <div className="rows">
              {running.map((each) => (
                <RunningEntry key={each.key} running={each} />
              ))}
            </div>
          </Section>
        ) : null}
      </div>
      {isPending ? null : (
        <Button
          size="xl"
          // Green is the next step, and while something runs, that is the next step.
          variant={isBusy ? 'default' : 'filled'}
          renderRoot={(props) => <Link to="/patient/find" {...props} />}
        >
          {t('patient.title')}
        </Button>
      )}
      <OwnList />
      {isIdle && data.length === 0 ? (
        <Section title={t('home.how')}>
          <ol className="steps">
            <li>{t('home.ask')}</li>
            <li>{t('home.answer')}</li>
            <li>{t('home.collect')}</li>
          </ol>
        </Section>
      ) : null}
      {isIdle && data.length > 0 ? (
        <>
          <p className="soft lead">{t('home.nothing')}</p>
          <Section title={t('patient.earlier')}>
            <div className="rows">
              {data.slice(0, LAST_HERE).map((each) => (
                <Entry key={each.request.id} activity={each} cameFrom="/patient" />
              ))}
            </div>
          </Section>
        </>
      ) : null}
    </Page>
  )
}
