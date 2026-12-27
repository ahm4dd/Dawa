import { Button, Loader } from '@mantine/core'
import { Link, Navigate, useParams } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Names } from '@/components/medicine-list'
import { MedicineName } from '@/components/medicine-name'
import { Notice } from '@/components/notice'
import { OpeningState } from '@/components/opening'
import { Page } from '@/components/page'
import { PharmacyFacts } from '@/components/pharmacy-facts'
import { Quantity } from '@/components/quantity'
import { Reference } from '@/components/reference'
import { Ring } from '@/components/ring'
import { RollingNumber } from '@/components/rolling-number'
import { Section } from '@/components/section'
import { TimeLeft } from '@/components/time-left'
import { CancelReservation, CloseRequest } from '@/features/patient/components/change-mind'
import { PharmacyOffer } from '@/features/patient/components/pharmacy-offer'
import { Timeline } from '@/features/patient/components/timeline'
import { useOwnActivity, useReserve } from '@/features/patient/hooks/use-patient'
import {
  areAllClosed,
  describeStep,
  isFree,
  isOver,
  isRunning,
  lastEnded,
  lineStep,
  openOffers,
  opensInTime,
  stepOf,
  stepsOf,
  stoppedAt,
} from '@/features/patient/lib/request-state'
import { useNow } from '@/hooks/use-now'
import { useTexts } from '@/lib/i18n'
import { scrollToTop } from '@/lib/rest'
import { useSound } from '@/lib/sound'

import type { RingPart } from '@/components/ring'
import type { Activity } from '@/features/patient/lib/request-state'
import type { PatientRequest, PatientReservation, RequestLine } from '@dawa/contracts'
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

const PLACES = { confirmed: 0, pending: 1, collected: 2 } as const

/** The news stands at the top, and the button that people have just used further down. */
function useNewsAtTop(standing: string): void {
  const shown = useRef(standing)
  useEffect(() => {
    if (shown.current !== standing) scrollToTop()
    shown.current = standing
  }, [standing])
}

function Progress({ activity }: { readonly activity: Activity }): ReactNode {
  const { t } = useTexts()
  const { request, reservations } = activity
  const { lines } = request
  // The time can end while nothing else happens.
  useNow()
  const steps = stepsOf(activity)
  const free = steps.filter((_, index) => isFree(activity, lines[index]?.id ?? ''))
  const over = free.find((step) => isOver(step))
  const canChoose = steps.includes('choose')
  useNewsAtTop(steps.join(' '))
  return (
    <>
      <Asked activity={activity} />
      {stoppedAt(activity).map(({ id, number }) => (
        <Notice key={id} kind="problem">
          {t('patient.stopped', { pharmacy: t('pharmacy.name', { number }) })}
          {canChoose ? ` ${t('patient.chooseOther')}` : null}
        </Notice>
      ))}
      <LastEnd activity={activity} isOver={over !== undefined} />
      {/* The code that somebody needs at a counter comes first. */}
      {reservations
        .toSorted((one, two) => PLACES[one.state] - PLACES[two.state])
        .map((reservation) => (
          <Reserved
            key={reservation.id}
            reservation={reservation}
            medicines={
              lines.length > 1 ? lines.filter(({ id }) => reservation.lineIds.includes(id)) : []
            }
          />
        ))}
      {over ? (
        <div className="empty">
          <Icon name={over === 'closed' ? 'close' : 'activity'} size={44} />
          <p role="status">{t(over === 'closed' ? 'patient.closed' : 'patient.ended')}</p>
          {free.length < lines.length ? (
            <Names
              names={lines
                .filter(({ id }) => isFree(activity, id))
                .map(({ medicine }) => medicine.name)}
            />
          ) : null}
        </div>
      ) : null}
      {free.length > 0 && !over ? <Answers request={request} /> : null}
      {canChoose ? <Offers activity={activity} /> : null}
      {steps.every((step) => step === 'none') ? <Notice>{t('patient.none')}</Notice> : null}
      <Timeline activity={activity} />
      {isRunning(stepOf(activity)) ? null : (
        <Button size="xl" renderRoot={(props) => <Link to="/patient/find" {...props} />}>
          {t('patient.again')}
        </Button>
      )}
      {free.length > 0 && !over ? (
        <CloseRequest requestId={request.id} keeps={reservations.length > 0} />
      ) : null}
    </>
  )
}

/** What the patient has asked for. Of several medicines, each says where it stands. */
function Asked({ activity }: { readonly activity: Activity }): ReactNode {
  const { t } = useTexts()
  const now = useNow()
  const { lines, reference } = activity.request
  return (
    <>
      <p className="soft lead">
        <Reference reference={reference} />
      </p>
      {lines.length === 1 ? (
        lines.map(({ id, medicine, packs }) => (
          <div key={id} className="card card--line">
            <MedicineName medicine={medicine} />
            <Quantity packs={packs} size={34} />
          </div>
        ))
      ) : (
        <ul className="rows">
          {lines.map((line) => {
            const { id, medicine, packs } = line
            const step = lineStep(activity, id)
            return (
              <li key={id} className="row">
                <MedicineName medicine={medicine} size={52}>
                  <span className="soft">{t('packs.count', { packs })}</span>
                  <span className="entry__status" data-step={step}>
                    {describeStep(activity, step, [line], now, t)}
                  </span>
                </MedicineName>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

interface LastEndProps {
  readonly activity: Activity
  readonly isOver: boolean
}

/** Why a medicine that was reserved is free again. That a pharmacy has stopped is said above. */
function LastEnd({ activity, isOver: isAllOver }: LastEndProps): ReactNode {
  const { t } = useTexts()
  const { lines } = activity.request
  const [last] = activity.ended
  if (!last || last.state === 'stopped') return null
  // Whoever has finished knows what they have cancelled, but not what a pharmacy has refused.
  if (isAllOver && last.state === 'cancelled') return null
  const freed = lines.filter(({ id }) => lastEnded(activity, id) === last)
  if (freed.length === 0) return null
  return (
    <Notice kind={last.state === 'declined' ? 'problem' : 'plain'}>
      {t(last.state === 'declined' ? 'patient.declined' : 'patient.cancelled', {
        pharmacy: t('pharmacy.name', { number: last.pharmacy.number }),
      })}
      {lines.length > 1 ? <Names names={freed.map(({ medicine }) => medicine.name)} /> : null}
    </Notice>
  )
}

/** The ring closes piece by piece while pharmacies answer. Bright pieces have the medicine. */
function Answers({ request }: { readonly request: PatientRequest }): ReactNode {
  const { t } = useTexts()
  const [sound] = useSound()
  const { asked, answered } = request.progress
  const isSeveral = request.lines.length > 1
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
              {t(part === 'yes' && isSeveral ? 'legend.some' : `legend.${part}`, { count })}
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

function Offers({ activity }: { readonly activity: Activity }): ReactNode {
  const { t } = useTexts()
  const reserve = useReserve()
  const now = useNow()
  const { request } = activity
  // Whoever has only what is reserved already offers nothing more.
  const offers = openOffers(activity)
  return (
    <Section title={t(request.lines.length > 1 ? 'offer.title' : 'patient.available')}>
      {areAllClosed(offers, now) ? (
        <Notice>
          {t(
            opensInTime(offers, request.expiresAt, now)
              ? 'patient.allClosed'
              : 'patient.allClosedLong',
          )}
        </Notice>
      ) : null}
      <div className="rows">
        {offers.map(({ pharmacy }) => {
          const offer = request.offers.find((each) => each.pharmacy.id === pharmacy.id)
          const has = new Set(offer?.lines.map(({ id }) => id))
          return (
            <PharmacyOffer
              key={pharmacy.id}
              pharmacy={pharmacy}
              lines={request.lines
                .filter(({ id }) => has.has(id))
                .map((line) => ({ ...line, isReserved: !isFree(activity, line.id) }))}
              asked={request.lines.length}
              busy={reserve.isPending}
              onReserve={(lineIds) =>
                reserve.mutate({ requestId: request.id, pharmacyId: pharmacy.id, lineIds })
              }
            />
          )
        })}
      </div>
      <ErrorNotice error={reserve.error} />
    </Section>
  )
}

interface ReservedProps {
  readonly reservation: PatientReservation
  /** Only if the patient has asked for several. */
  readonly medicines: readonly RequestLine[]
}

function Reserved({ reservation, medicines }: ReservedProps): ReactNode {
  const { t } = useTexts()
  const { state, pickupCode } = reservation
  const pharmacy = t('pharmacy.name', { number: reservation.pharmacy.number })
  const names =
    medicines.length > 0 ? <Names names={medicines.map(({ medicine }) => medicine.name)} /> : null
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
            {names}
            <p className="soft">{t('patient.pending')}</p>
          </div>
        ) : null}
        {state === 'confirmed' ? (
          <div className="ticket">
            <div className="ticket__top">
              <p className="ticket__title">{t('patient.confirmed')}</p>
              <p>{pharmacy}</p>
              {names}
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
            {names}
          </div>
        ) : null}
      </div>
      {state === 'collected' ? null : (
        <Section title={pharmacy}>
          <OpeningState openings={reservation.pharmacy.openings} />
          <PharmacyFacts pharmacy={reservation.pharmacy} />
          <CancelReservation reservationId={reservation.id} />
        </Section>
      )}
    </>
  )
}
