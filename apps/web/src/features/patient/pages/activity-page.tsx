import { Button, Loader } from '@mantine/core'
import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { Entry } from '@/features/patient/components/entry'
import { OwnPharmacies } from '@/features/patient/components/own-pharmacies'
import { useOwnActivity } from '@/features/patient/hooks/use-patient'
import { isNow } from '@/features/patient/lib/request-state'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** So many of the earlier ones stand here. The others have a page with a search. */
const EARLIER_HERE = 5

export function ActivityPage(): ReactNode {
  const { t } = useTexts()
  const activity = useOwnActivity()
  const all = activity.data ?? []
  const running = all.filter((each) => isNow(each))
  const earlier = all.filter((each) => !running.includes(each))
  return (
    <Page title={t('patient.activity')}>
      <ErrorNotice error={activity.error} />
      {activity.isPending ? <Loader aria-label={t('app.loading')} /> : null}
      {activity.data?.length === 0 ? (
        <div className="empty">
          <Icon name="activity" size={44} />
          <p>{t('patient.empty')}</p>
          <Button size="lg" renderRoot={(props) => <Link to="/patient/find" {...props} />}>
            {t('patient.title')}
          </Button>
        </div>
      ) : null}
      {running.length > 0 ? (
        <Section title={t('patient.now')}>
          <div className="rows">
            {running.map((each) => (
              <Entry key={each.request.id} activity={each} />
            ))}
          </div>
        </Section>
      ) : null}
      {earlier.length > 0 ? (
        <Section title={t('patient.earlier')}>
          <div className="rows">
            {earlier.slice(0, EARLIER_HERE).map((each) => (
              <Entry key={each.request.id} activity={each} />
            ))}
            {earlier.length > EARLIER_HERE ? (
              <Link to="/patient/activity/earlier" className="row">
                <Icon name="find" size={28} />
                <span className="named__text">
                  <strong>{t('history.title')}</strong>
                  <span className="soft">{t('history.why')}</span>
                </span>
                <Icon name="next" size={20} />
              </Link>
            ) : null}
          </div>
        </Section>
      ) : null}
      {/* After the requests, or they would push it down. */}
      {activity.data ? <OwnPharmacies /> : null}
    </Page>
  )
}
