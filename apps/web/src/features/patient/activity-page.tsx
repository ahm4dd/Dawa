import { Button, Loader } from '@mantine/core'
import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicinePicture } from '@/components/medicine-picture'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { When } from '@/components/when'
import { useTexts } from '@/lib/i18n'
import { useNow } from '@/lib/use-now'

import { happeningsOf } from './happenings'
import { isRunning, statusOf, stepOf, stoppedAt } from './request-state'
import { useOwnActivity } from './use-patient'

import type { Activity } from './happenings'
import type { ReactNode } from 'react'

export function ActivityPage(): ReactNode {
  const { t } = useTexts()
  const activity = useOwnActivity()
  const all = activity.data ?? []
  const running = all.filter(
    (each) => stoppedAt(each) ?? isRunning(stepOf(each.request, each.reservation)),
  )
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
  const { request, reservation } = activity
  const { id, medicine, packs } = request
  const now = useNow()
  const last = happeningsOf(activity).findLast(({ at }) => at)
  return (
    <Link className="row entry" to="/patient/activity/$requestId" params={{ requestId: id }}>
      <MedicinePicture medicine={medicine} size={52} />
      <span className="named__text">
        <strong>
          <bdi>{medicine.name}</bdi>
        </strong>
        <span
          className="entry__status"
          data-step={stoppedAt(activity) ? 'stopped' : stepOf(request, reservation)}
        >
          {statusOf(activity, now, t)}
        </span>
        <span className="soft">
          {t('packs.count', { packs })} · <When at={last?.at ?? request.askedAt} />
        </span>
      </span>
      {reservation?.pickupCode ? (
        <bdi className="entry__code">{reservation.pickupCode}</bdi>
      ) : (
        <Icon name="next" size={20} />
      )}
    </Link>
  )
}
