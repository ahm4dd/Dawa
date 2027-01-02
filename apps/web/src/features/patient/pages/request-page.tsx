import { Button, Loader } from '@mantine/core'
import { Navigate, useLocation, useParams } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { LineName, nameOf, shownOf } from '@/components/line-name'
import { Names } from '@/components/medicine-list'
import { Notice } from '@/components/notice'
import { OpeningState } from '@/components/opening'
import { Page } from '@/components/page'
import { PharmacyFacts } from '@/components/pharmacy-facts'
import { QrCode } from '@/components/qr-code'
import { Quantity } from '@/components/quantity'
import { RecallWarning } from '@/components/recall-warning'
import { Reference } from '@/components/reference'
import { Ring } from '@/components/ring'
import { RollingNumber } from '@/components/rolling-number'
import { Section } from '@/components/section'
import { TimeLeft } from '@/components/time-left'
import { AskAgain } from '@/features/patient/components/ask-again'
import { CancelReservation, CloseRequest } from '@/features/patient/components/change-mind'
import { PharmacyOffer } from '@/features/patient/components/pharmacy-offer'
import { Timeline } from '@/features/patient/components/timeline'
import { useAllActivity, useOwnActivity, useReserve } from '@/features/patient/hooks/use-patient'
import { acceptedIn } from '@/features/patient/lib/offered'
import {
  areAllClosed,
  describeStep,
  isFree,
  isOver,
  isRunning,
  DO_NOT_GO_TEXTS,
  lastEnded,
  lineStep,
  heldIn,
  openOffers,
  packsOf,
  opensInTime,
  stepOf,
  stepsOf,
  doNotGoTo,
} from '@/features/patient/lib/request-state'
import { useNow } from '@/hooks/use-now'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'
import { isRecalled } from '@/lib/recalls'
import { scrollToTop } from '@/lib/rest'
import { useSound } from '@/lib/sound'

import type { RingPart } from '@/components/ring'
import type { Activity } from '@/features/patient/lib/request-state'
import type { PatientRequest, PatientReservation } from '@dawa/contracts'
import type { ReactNode } from 'react'

export function RequestPage(): ReactNode {
  const { t } = useTexts()
  const { requestId } = useParams({ from: '/patient/activity/$requestId' })
  const cameFrom = useLocation({ select: ({ state }) => state.cameFrom })
  const { data, fetchStatus } = useOwnActivity()
  const isNew = data?.some(({ request }) => request.id === requestId) ?? false
  // Only an older one is looked for among all, and not one that was asked for a moment ago. Without a
  // connection the list waits, and then it is not idle either.
  const isOlder = data !== undefined && !isNew && fetchStatus === 'idle'
  const { all, error, isComplete, tryAgain } = useAllActivity({ isWanted: isOlder })
  const found = all.find(({ request }) => request.id === requestId)
  // It is too old, or the demo was reset.
  if (isOlder && isComplete && !found) return <Navigate to="/patient/find" replace />
  return (
    <Page
      title={t('patient.activity')}
      back={cameFrom ?? '/patient/activity'}
      returns={cameFrom !== undefined}
    >
      <ErrorNotice error={error} />
      {error && !found ? (
        <Button variant="default" size="lg" onClick={() => void tryAgain()}>
          {t('history.again')}
        </Button>
      ) : null}
      {found ? <Progress activity={found} /> : null}
      {found || error ? null : <Loader aria-label={t('app.loading')} />}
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
  // At the counter only the code matters, and nobody should have to scroll for it.
  const hasCode = reservations.some(({ state }) => state === 'confirmed')
  return (
    <>
      <p className="soft lead">
        <Reference reference={request.reference} />
      </p>
      {hasCode ? null : <Asked activity={activity} />}
      {doNotGoTo(activity).map(({ id, number, why, lineIds }) => (
        <Notice key={id} kind="problem">
          {t(DO_NOT_GO_TEXTS[why], { pharmacy: t('pharmacy.name', { number }) })}
          {canChoose ? ` ${t('patient.chooseOther')}` : null}
          {/* The same pharmacy may still have the others. */}
          {lines.length > 1 && why === 'called-off' ? (
            <Names
              names={lines
                .filter((line) => lineIds.includes(line.id))
                .map((line) => shownOf(line, t).name)}
            />
          ) : null}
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
            lines={lines}
            isNamed={
              lines.length > 1 ||
              lines.some((line) => !line.medicine || line.packs !== packsOf(activity, line))
            }
          />
        ))}
      {hasCode ? <Asked activity={activity} /> : null}
      {over ? (
        <div className="empty">
          <Icon name={over === 'closed' ? 'close' : 'activity'} size={44} />
          <p role="status">{t(over === 'closed' ? 'patient.closed' : 'patient.ended')}</p>
          {free.length < lines.length ? (
            <Names
              names={lines
                .filter(({ id }) => isFree(activity, id))
                .map((line) => shownOf(line, t).name)}
            />
          ) : null}
        </div>
      ) : null}
      {lines
        .filter(({ id, medicine }) => isRecalled(medicine) && isFree(activity, id))
        .map((line) => (
          <Notice key={line.id} kind="problem">
            {lines.length > 1 ? (
              <>
                <bdi>{nameOf(line, t)}</bdi>:{' '}
              </>
            ) : null}
            {t('recall.patient')}
          </Notice>
        ))}
      {free.length > 0 && !over ? <Answers request={request} /> : null}
      {canChoose ? <Offers activity={activity} /> : <StillThere activity={activity} />}
      {steps.every((step) => step === 'none') ? <Notice>{t('patient.none')}</Notice> : null}
      <Timeline activity={activity} />
      {isRunning(stepOf(activity)) ? null : <AskAgain lines={lines} />}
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
  const { lines } = activity.request
  if (lines.length === 1) {
    return lines.map((line) => {
      const packs = packsOf(activity, line)
      return (
        <div key={line.id} className="card card--line">
          <LineName line={line}>
            {packs < line.packs ? (
              <strong>{t('packs.of', { packs, all: line.packs })}</strong>
            ) : null}
          </LineName>
          <Quantity packs={packs} size={34} />
        </div>
      )
    })
  }
  return (
    <ul className="rows">
      {lines.map((line) => {
        const { id } = line
        const packs = packsOf(activity, line)
        const step = lineStep(activity, id)
        return (
          <li key={id} className="row">
            <LineName line={line} size={52}>
              <span className="soft">
                {packs < line.packs
                  ? t('packs.of', { packs, all: line.packs })
                  : t('packs.count', { packs })}
              </span>
              <span className="entry__status" data-step={step}>
                {describeStep(activity, step, [line], now, t)}
              </span>
            </LineName>
          </li>
        )
      })}
    </ul>
  )
}

interface LastEndProps {
  readonly activity: Activity
  readonly isOver: boolean
}

const END_TEXTS = {
  declined: 'patient.declined',
  lapsed: 'patient.lapsed',
  expired: 'patient.expired',
  refused: 'patient.refused',
  cancelled: 'patient.cancelled',
} as const

/** Why a medicine that was reserved is free again. Where not to go is said above. */
function LastEnd({ activity, isOver: isAllOver }: LastEndProps): ReactNode {
  const { t } = useTexts()
  const { lines } = activity.request
  const [last] = activity.ended
  if (!last || last.state === 'stopped' || last.state === 'called-off') return null
  // Whoever has finished knows what they have cancelled, but not what a pharmacy has refused.
  if (isAllOver && last.state === 'cancelled') return null
  const freed = lines.filter(({ id }) => lastEnded(activity, id) === last)
  if (freed.length === 0) return null
  return (
    <Notice kind={last.state === 'cancelled' ? 'plain' : 'problem'}>
      {t(END_TEXTS[last.state], {
        pharmacy: t('pharmacy.name', { number: last.pharmacy.number }),
      })}
      {lines.length > 1 ? <Names names={freed.map((line) => shownOf(line, t).name)} /> : null}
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
          return (
            <PharmacyOffer
              key={pharmacy.id}
              pharmacy={pharmacy}
              lines={request.lines.flatMap((line) => {
                const has = offer?.lines.find(({ id }) => id === line.id)
                return has ? [{ ...line, ...has, isReserved: !isFree(activity, line.id) }] : []
              })}
              asked={request.lines.length}
              busy={reserve.isPending}
              onReserve={(chosen) =>
                reserve.mutate({
                  requestId: request.id,
                  pharmacyId: pharmacy.id,
                  lineIds: chosen.map(({ id }) => id),
                  accepted: acceptedIn(chosen),
                })
              }
            />
          )
        })}
      </div>
      <ErrorNotice error={reserve.error} />
    </Section>
  )
}

/**
 * What cannot be reserved here stays when nothing can be chosen any more: the patient may be on the
 * way there, and needs the address and the telephone number (FR-RSP-014).
 */
function StillThere({ activity }: { readonly activity: Activity }): ReactNode {
  const { t } = useTexts()
  const { request } = activity
  const there = request.offers.flatMap(({ pharmacy, lines }) => {
    const unlisted = request.lines.flatMap((line) => {
      const has = lines.find(({ id, answer }) => id === line.id && answer === 'unlisted')
      return has && isFree(activity, line.id) ? [{ ...line, ...has, isReserved: false }] : []
    })
    return unlisted.length > 0 ? [{ pharmacy, lines: unlisted }] : []
  })
  if (there.length === 0) return null
  return (
    <Section title={t(request.lines.length > 1 ? 'offer.title' : 'patient.available')}>
      <div className="rows">
        {there.map(({ pharmacy, lines }) => (
          <PharmacyOffer
            key={pharmacy.id}
            pharmacy={pharmacy}
            lines={lines}
            asked={request.lines.length}
          />
        ))}
      </div>
    </Section>
  )
}

interface ReservedProps {
  readonly reservation: PatientReservation
  /** Everything that the patient asked for. */
  readonly lines: PatientRequest['lines']
  /** Several medicines, a typed name or fewer packs: then it says what is reserved. */
  readonly isNamed: boolean
}

function Reserved({ reservation, lines, isNamed }: ReservedProps): ReactNode {
  const { t } = useTexts()
  const held = heldIn(reservation, lines).filter(({ isKeptBack }) => !isKeptBack)
  const { state, pickupCode, endsAt } = reservation
  const pharmacy = t('pharmacy.name', { number: reservation.pharmacy.number })
  const names = isNamed ? (
    <span className="names">
      {held.map((each, index) => (
        // Two names can mean the same medicine, so the place is the key.
        // oxlint-disable-next-line react/no-array-index-key
        <span key={index}>
          <bdi>{nameOf(each, t)}</bdi> – {t('packs.count', { packs: each.packs })}
          {index < held.length - 1 ? ' ·' : null}
        </span>
      ))}
    </span>
  ) : null
  return (
    <>
      {/* Above the code: whoever is about to go there has to read it first (FR-ADM-044). */}
      {reservation.medicines
        // What was collected is only told about if all packs are recalled.
        .filter(
          ({ medicine, isKeptBack }) =>
            state !== 'collected' || (isRecalled(medicine) && !isKeptBack),
        )
        .map(({ medicine }, index) => (
          <RecallWarning
            // Two names can mean the same medicine, so the place is the key.
            // oxlint-disable-next-line react/no-array-index-key
            key={index}
            medicine={medicine}
            all={state === 'collected' ? 'recall.collected' : 'recall.heldAll'}
            some="recall.heldSome"
            isNamed={lines.length > 1}
          />
        ))}
      {/* Also after the recall has ended: nobody has given it to the patient (CR-40). */}
      {reservation.medicines.map(({ medicine, isKeptBack }, index) =>
        isKeptBack ? (
          // Two names can mean the same medicine, so the place is the key.
          // oxlint-disable-next-line react/no-array-index-key
          <Notice key={index} kind="problem">
            <bdi>{medicine.name}</bdi> – {t('recall.keptBack')}
          </Notice>
        ) : null,
      )}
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
              {pickupCode ? <QrCode text={pickupCode} label={t('patient.qr')} width={150} /> : null}
              <p>{t('patient.show')}</p>
              {endsAt ? (
                <p className="ticket__until">
                  <strong>{t('patient.collectBy', { time: time(endsAt) })}</strong>
                </p>
              ) : null}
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
      {/* Outside, or a screen reader would read all of the above again every minute. */}
      {endsAt ? (
        <p className="reserved__left">
          <TimeLeft until={endsAt} />
        </p>
      ) : null}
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
