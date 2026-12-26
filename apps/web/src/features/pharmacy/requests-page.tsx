import { Loader } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineName } from '@/components/medicine-name'
import { Page } from '@/components/page'
import { RollingNumber } from '@/components/rolling-number'
import { Section } from '@/components/section'
import { SilenceNotice } from '@/components/sound-switch'
import { When } from '@/components/when'
import { useTexts } from '@/lib/i18n'

import { AnsweredRow } from './answered-row'
import { ClosedNotice } from './closed-notice'
import { useCurrentPharmacy } from './current-pharmacy'
import { ParticipationNotice, useTakesPart } from './participation'
import { PauseNotice } from './pause'
import { RequestCard } from './request-card'
import { isToAnswer, useBoard } from './use-pharmacy'

import type { ReactNode } from 'react'

export function RequestsPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const requests = useBoard(id)
  const takesPart = useTakesPart(id)
  const open = requests.data?.filter(isToAnswer) ?? []
  const answered = requests.data?.filter(({ answer, closed: over }) => answer && !over) ?? []
  const closed = requests.data?.filter(({ closed: over }) => over) ?? []
  return (
    <Page title={t('staff.requests')}>
      <p className="soft lead">{t('pharmacy.name', { number })}</p>
      <ParticipationNotice pharmacyId={id} />
      {takesPart ? <PauseNotice pharmacyId={id} /> : null}
      {takesPart ? <ClosedNotice pharmacyId={id} /> : null}
      <SilenceNotice />
      <ErrorNotice error={requests.error} />
      {requests.isPending ? <Loader aria-label={t('app.loading')} /> : null}
      {takesPart && requests.data?.length === 0 ? (
        <div className="empty">
          <Icon name="requests" size={44} />
          <p role="status">{t('staff.noRequests')}</p>
        </div>
      ) : null}
      {takesPart && requests.data?.length ? (
        <p className="tally" role="status">
          <span className="sr">{open.length} </span>
          <RollingNumber value={open.length} size={88} />
          <strong>{t('staff.toAnswer')}</strong>
        </p>
      ) : null}
      {takesPart
        ? open.map((request) => <RequestCard key={request.id} pharmacyId={id} request={request} />)
        : null}
      {answered.length > 0 ? (
        <Section title={t('staff.answered')}>
          <div className="rows">
            {answered.map((request) => (
              <AnsweredRow key={request.id} pharmacyId={id} request={request} />
            ))}
          </div>
        </Section>
      ) : null}
      {closed.length > 0 ? (
        <Section title={t('staff.closedOnes')}>
          <div className="rows">
            {closed.map(({ id: requestId, medicine, packs, askedAt }) => (
              <article key={requestId} className="row enter">
                <MedicineName medicine={medicine}>
                  <span className="soft">
                    {t('packs.count', { packs })} · <When at={askedAt} />
                  </span>
                  <span className="verdict">{t('staff.closed')}</span>
                </MedicineName>
              </article>
            ))}
          </div>
        </Section>
      ) : null}
    </Page>
  )
}
