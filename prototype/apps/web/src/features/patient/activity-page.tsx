import { Button, Loader } from '@mantine/core'
import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicinePicture } from '@/components/medicine-picture'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import { isRunning, STEP_TEXTS, stepOf } from './request-state'
import { useOwnActivity } from './use-patient'

import type { PatientRequest, PatientReservation } from '@dawa/contracts'
import type { ReactNode } from 'react'

export function ActivityPage(): ReactNode {
  const { t } = useTexts()
  const activity = useOwnActivity()
  const all = activity.data ?? []
  const running = all.filter(({ request, reservation }) => isRunning(stepOf(request, reservation)))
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
              <Entry key={each.request.id} {...each} />
            ))}
          </div>
        </Section>
      ) : null}
      {earlier.length > 0 ? (
        <Section title={t('patient.earlier')}>
          <div className="rows">
            {earlier.map((each) => (
              <Entry key={each.request.id} {...each} />
            ))}
          </div>
        </Section>
      ) : null}
    </Page>
  )
}

interface EntryProps {
  readonly request: PatientRequest
  readonly reservation: PatientReservation | undefined
}

function Entry({ request, reservation }: EntryProps): ReactNode {
  const { t } = useTexts()
  const { id, medicine, packs, askedAt, progress } = request
  return (
    <Link className="row entry" to="/patient/activity/$requestId" params={{ requestId: id }}>
      <MedicinePicture medicine={medicine} />
      <span className="named__text">
        <strong>
          <bdi>{medicine.name}</bdi>
        </strong>
        <span>{t(STEP_TEXTS[stepOf(request, reservation)], progress)}</span>
        <span className="soft">
          {t('packs.count', { packs })} · {time(askedAt)}
        </span>
      </span>
      <Icon name="next" size={20} />
    </Link>
  )
}
