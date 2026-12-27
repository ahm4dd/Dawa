import { Button, Loader } from '@mantine/core'
import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { ShortNames } from '@/components/medicine-list'
import { MedicinePicture } from '@/components/medicine-picture'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { When } from '@/components/when'
import { useTexts } from '@/lib/i18n'
import { useNow } from '@/lib/use-now'

import { happeningsOf } from './happenings'
import { isRunning, statusOf, stepOf, stoppedAt } from './request-state'
import { useOwnActivity } from './use-patient'

import type { Activity } from './request-state'
import type { ReactNode } from 'react'

export function ActivityPage(): ReactNode {
  const { t } = useTexts()
  const activity = useOwnActivity()
  const all = activity.data ?? []
  const running = all.filter((each) => stoppedAt(each).length > 0 || isRunning(stepOf(each)))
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
            {earlier.map((each) => (
              <Entry key={each.request.id} activity={each} />
            ))}
          </div>
        </Section>
      ) : null}
    </Page>
  )
}

/** One request: what it is, where it stands, and when something last happened. */
function Entry({ activity }: { readonly activity: Activity }): ReactNode {
  const { t } = useTexts()
  const { id, lines, askedAt } = activity.request
  const medicines = lines.map(({ medicine }) => medicine)
  const [first] = lines
  const code = activity.reservations.find(({ pickupCode }) => pickupCode)?.pickupCode
  const now = useNow()
  const last = happeningsOf(activity).findLast(({ at }) => at)
  return (
    <Link className="row entry" to="/patient/activity/$requestId" params={{ requestId: id }}>
      {first ? <MedicinePicture medicine={first.medicine} size={52} /> : null}
      <span className="named__text">
        <strong>
          <ShortNames medicines={medicines} />
        </strong>
        <span
          className="entry__status"
          data-step={stoppedAt(activity).length > 0 ? 'stopped' : stepOf(activity)}
        >
          {statusOf(activity, now, t)}
        </span>
        <span className="soft">
          {/* Several medicines have different numbers, and the page of the request shows them. */}
          {first && lines.length === 1 ? `${t('packs.count', { packs: first.packs })} · ` : null}
          <When at={last?.at ?? askedAt} />
        </span>
      </span>
      {code ? <bdi className="entry__code">{code}</bdi> : <Icon name="next" size={20} />}
    </Link>
  )
}
