import { Button, Loader } from '@mantine/core'
import { Link, Navigate, useParams } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineName } from '@/components/medicine-name'
import { Notice } from '@/components/notice'
import { OpeningState } from '@/components/opening'
import { Page } from '@/components/page'
import { PharmacyFacts } from '@/components/pharmacy-facts'
import { Quantity } from '@/components/quantity'
import { Ring } from '@/components/ring'
import { RollingNumber } from '@/components/rolling-number'
import { Section } from '@/components/section'
import { TimeLeft } from '@/components/time-left'
import { useTexts } from '@/lib/i18n'
import { scrollToTop } from '@/lib/rest'
import { useSound } from '@/lib/sound'
import { useNow } from '@/lib/use-now'

import { CancelReservation, CloseRequest } from './change-mind'
import { PharmacyOffer } from './pharmacy-offer'
import { areAllClosed, isOver, isRunning, opensInTime, stepOf, stoppedAt } from './request-state'
import { Timeline } from './timeline'
import { useOwnActivity, useReserve } from './use-patient'

import type { Activity } from './happenings'
import type { RingPart } from '@/components/ring'
import type { PatientRequest, PatientReservation } from '@dawa/contracts'
import type { ReactNode } from 'react'

export function RequestPage(): ReactNode {
  const { t } = useTexts()
  const { requestId } = useParams({ from: '/patient/activity/$requestId' })
  const activity = useOwnActivity()
  const found = activity.data?.find(({ request }) => request.id === requestId)
  // A finished fetch without this request means that the demo was reset.
  if (activity.data && !found && !activity.isFetching)
    return <Navigate to="/patient/find" replace />
  return (
    <Page title={t('patient.activity')} back="/patient/activity">
      <ErrorNotice error={activity.error} />
      {found ? <Progress activity={found} /> : <Loader aria-label={t('app.loading')} />}
    </Page>
  )
}

function Progress({ activity }: { readonly activity: Activity }): ReactNode {
  const { t } = useTexts()
  const { request, reservation } = activity
  const [ended] = activity.ended
  const stopped = stoppedAt(activity)
  const step = stepOf(request, reservation)
  // The news stands at the top, and the button that people have just used further down.
  const shown = useRef(step)
  useEffect(() => {
    if (shown.current !== step) scrollToTop()
    shown.current = step
  }, [step])
  return (
    <>
      <div className="card card--line">
        <MedicineName medicine={request.medicine} />
        <Quantity packs={request.packs} size={34} />
      </div>
      {stopped ? (
        <Notice kind="problem">
          {t('patient.stopped', { pharmacy: t('pharmacy.name', { number: stopped.number }) })}
          {step === 'choose' ? ` ${t('patient.chooseOther')}` : null}
        </Notice>
      ) : null}
      {ended && ended.state !== 'stopped' && !reservation && !isOver(step) ? (
        <Notice kind={ended.state === 'declined' ? 'problem' : 'plain'}>
          {t(ended.state === 'declined' ? 'patient.declined' : 'patient.cancelled', {
            pharmacy: t('pharmacy.name', { number: ended.pharmacy.number }),
          })}
        </Notice>
      ) : null}
      {reservation ? <Reserved reservation={reservation} /> : null}
      {isOver(step) ? (
        <div className="empty">
          <Icon name={step === 'closed' ? 'close' : 'activity'} size={44} />
          <p role="status">{t(step === 'closed' ? 'patient.closed' : 'patient.ended')}</p>
        </div>
      ) : null}
      {reservation || isOver(step) ? null : <Answers request={request} />}
      {step === 'choose' ? <Offers request={request} /> : null}
      {step === 'none' ? <Notice>{t('patient.none')}</Notice> : null}
      <Timeline activity={activity} />
      {isRunning(step) ? null : (
        <Button size="xl" renderRoot={(props) => <Link to="/patient/find" {...props} />}>
          {t('patient.again')}
        </Button>
      )}
      {reservation && step !== 'collected' ? (
        <CancelReservation reservationId={reservation.id} />
      ) : null}
      {reservation || isOver(step) ? null : <CloseRequest requestId={request.id} />}
    </>
  )
}

/** The ring closes piece by piece while pharmacies answer. Bright pieces have the medicine. */
function Answers({ request }: { readonly request: PatientRequest }): ReactNode {
  const { t } = useTexts()
  const [sound] = useSound()
  const { asked, answered } = request.progress
  // Once there is something to choose, the choice is what matters.
  const isCompact = request.offers.length > 0
  const parts = Array.from({ length: asked }, (_, index): RingPart => {
    if (index < request.offers.length) return 'yes'
    return index < answered ? 'no' : 'waiting'
  })
  return (
    <div className="answers" data-compact={isCompact}>
      <Ring parts={parts}>
        <span className="answers__count" dir="ltr" aria-hidden="true">
          <RollingNumber value={answered} size={isCompact ? 36 : 68} />
          <span className="soft">/ {asked}</span>
        </span>
      </Ring>
      <p role="status">
        <strong>{t('patient.progress', { asked, answered })}</strong>
      </p>
      <ul className="legend">
        {(['yes', 'no', 'waiting'] as const).map((part) => {
          const count = parts.filter((each) => each === part).length
          return count > 0 ? (
            <li key={part} data-part={part}>
              {t(`legend.${part}`, { count })}
            </li>
          ) : null
        })}
      </ul>
      <TimeLeft until={request.expiresAt} />
      {answered < asked && sound && !isCompact ? (
        <p className="soft">{t('patient.keepOpen')}</p>
      ) : null}
    </div>
  )
}

function Offers({ request }: { readonly request: PatientRequest }): ReactNode {
  const { t } = useTexts()
  const reserve = useReserve()
  const now = useNow()
  return (
    <Section title={t('patient.available')}>
      {areAllClosed(request, now) ? (
        <Notice>
          {t(opensInTime(request, now) ? 'patient.allClosed' : 'patient.allClosedLong')}
        </Notice>
      ) : null}
      <div className="rows">
        {request.offers.map(({ pharmacy }) => (
          <PharmacyOffer
            key={pharmacy.id}
            pharmacy={pharmacy}
            busy={reserve.isPending}
            onReserve={() => reserve.mutate({ requestId: request.id, pharmacyId: pharmacy.id })}
          />
        ))}
      </div>
      <ErrorNotice error={reserve.error} />
    </Section>
  )
}

function Reserved({ reservation }: { readonly reservation: PatientReservation }): ReactNode {
  const { t } = useTexts()
  const { state, pickupCode } = reservation
  const pharmacy = t('pharmacy.name', { number: reservation.pharmacy.number })
  return (
    <>
      <div role="status">
        {state === 'pending' ? (
          <div className="answers">
            <Ring parts={['waiting']}>
              <Icon name="reserved" size={64} />
            </Ring>
            <p>
              <strong>{pharmacy}</strong>
            </p>
            <p className="soft">{t('patient.pending')}</p>
          </div>
        ) : null}
        {state === 'confirmed' ? (
          <div className="ticket">
            <div className="ticket__top">
              <p className="ticket__title">{t('patient.confirmed')}</p>
              <p>{pharmacy}</p>
            </div>
            <div className="ticket__bottom">
              <p>{t('patient.code')}</p>
              <div className="ticket__code" dir="ltr" data-testid="pickup-code">
                {[...(pickupCode ?? '')].map((letter, index) => (
                  // The same letter can come twice, so the place is the key.
                  // oxlint-disable-next-line react/no-array-index-key
                  <span key={index}>{letter}</span>
                ))}
              </div>
              <p>{t('patient.show')}</p>
            </div>
          </div>
        ) : null}
        {state === 'collected' ? (
          <div className="answers">
            <Ring parts={['yes']}>
              <span className="tick">
                <Icon name="check" size={96} />
              </span>
            </Ring>
            <p>
              <strong>{t('patient.collected')}</strong>
            </p>
            <p className="soft">{pharmacy}</p>
          </div>
        ) : null}
      </div>
      {state === 'collected' ? null : (
        <Section title={pharmacy}>
          <OpeningState openings={reservation.pharmacy.openings} />
          <PharmacyFacts pharmacy={reservation.pharmacy} />
        </Section>
      )}
    </>
  )
}
