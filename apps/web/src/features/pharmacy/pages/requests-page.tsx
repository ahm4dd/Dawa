import { Loader } from '@mantine/core'
import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineList } from '@/components/medicine-list'
import { Page } from '@/components/page'
import { RollingNumber } from '@/components/rolling-number'
import { Section } from '@/components/section'
import { SilenceNotice } from '@/components/sound-switch'
import { AnsweredRow } from '@/features/pharmacy/components/answered-row'
import { ClosedNotice } from '@/features/pharmacy/components/closed-notice'
import { ParticipationNotice, useTakesPart } from '@/features/pharmacy/components/participation'
import { PauseNotice } from '@/features/pharmacy/components/pause'
import { RequestCard } from '@/features/pharmacy/components/request-card'
import { SilentNotice } from '@/features/pharmacy/components/silent-notice'
import {
  isAnswered,
  isToAnswer,
  useBoard,
  useOwnName,
} from '@/features/pharmacy/hooks/use-pharmacy'
import { useCurrentPharmacy } from '@/features/pharmacy/lib/current-pharmacy'
import { mostUrgentFirst } from '@/features/pharmacy/lib/urgent'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

export function RequestsPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const name = useOwnName()
  const requests = useBoard(id)
  const takesPart = useTakesPart(id)
  const open = mostUrgentFirst(
    requests.data?.filter(isToAnswer) ?? [],
    ({ answerUntil }) => answerUntil,
  )
  const answered = requests.data?.filter((each) => isAnswered(each) && !each.closed) ?? []
  const closed = requests.data?.filter(({ closed: over }) => over) ?? []
  return (
    <Page title={t('staff.requests')}>
      <p className="soft lead">{name}</p>
      <ParticipationNotice pharmacyId={id} />
      {takesPart ? <PauseNotice pharmacyId={id} /> : null}
      {takesPart ? <ClosedNotice pharmacyId={id} /> : null}
      {takesPart ? <SilentNotice /> : null}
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
      {/* Below what waits for a tap, because it leaves after the first touch (issue 234). */}
      <SilenceNotice />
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
            {closed.map(({ id: requestId, lines, askedAt }) => (
              <article key={requestId} className="row enter">
                <MedicineList medicines={lines} at={askedAt}>
                  <span className="verdict">{t('staff.closed')}</span>
                </MedicineList>
              </article>
            ))}
          </div>
        </Section>
      ) : null}
      <Link
        to="/pharmacy/$number/requests/earlier"
        params={{ number: String(number) }}
        className="row"
      >
        <Icon name="find" size={28} />
        <span className="named__text">
          <strong>{t('earlier.title')}</strong>
          <span className="soft">{t('earlier.why')}</span>
        </span>
        <Icon name="next" size={20} />
      </Link>
    </Page>
  )
}
