import { Button, Menu } from '@mantine/core'
import { useEffect, useEffectEvent, useRef } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { GlassMenu } from '@/components/glass-menu'
import { nameOf } from '@/components/line-name'
import { MedicineName } from '@/components/medicine-name'
import { Quantity } from '@/components/quantity'
import { RecallWarning } from '@/components/recall-warning'
import { TimeLeft } from '@/components/time-left'
import { When } from '@/components/when'
import { useDecline, useReservations, useSetAside } from '@/features/pharmacy/hooks/use-pharmacy'
import { promisedPacks } from '@/features/pharmacy/lib/promised'
import { HOLD_REASONS } from '@/features/pharmacy/lib/reasons'
import { useTexts } from '@/lib/i18n'

import type { PharmacyReservation } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface ReservationCardProps {
  readonly pharmacyId: string
  readonly reservation: PharmacyReservation
  /** Another card was here a moment ago, so a tap may have been meant for that one. */
  readonly isTooSoon: boolean
  readonly onDecide: (id: string) => void
  /** The command is over, and the card is still here. */
  readonly onUndecide: (id: string) => void
}

/** A reserved medicine that has to be taken from the shelf now. */
export function ReservationCard({
  pharmacyId,
  reservation,
  isTooSoon,
  onDecide,
  onUndecide,
}: ReservationCardProps): ReactNode {
  const { t } = useTexts()
  const setAside = useSetAside(pharmacyId, reservation.id)
  const decline = useDecline(pharmacyId, reservation.id)
  const all = useReservations(pharmacyId).data ?? []
  const isBusy = setAside.isPending || decline.isPending
  // Not in `onSettled`: that can come before the page has heard that the card is gone.
  const undecide = useEffectEvent(() => onUndecide(reservation.id))
  const wasBusy = useRef(false)
  useEffect(() => {
    if (wasBusy.current && !isBusy) undecide()
    wasBusy.current = isBusy
  }, [isBusy])
  return (
    <article
      className="card"
      data-news={reservation.id}
      tabIndex={-1}
      aria-label={reservation.medicines.map((each) => nameOf(each, t)).join(', ')}
    >
      {/* All of them or none: the patient comes once for everything (FR-RES-001). */}
      {reservation.medicines.map(({ medicine, packs }, index) => {
        // One pack must not be promised twice (FR-RES-024).
        const promised = promisedPacks(all, medicine.id)
        return (
          // Two names can mean the same medicine, so the place is the key.
          // oxlint-disable-next-line react/no-array-index-key
          <div key={index} className="item">
            <MedicineName medicine={medicine} size={72} />
            <Quantity packs={packs} size={44} />
            {promised > 0 ? (
              <p className="item__note">{t('staff.promised', { packs: promised })}</p>
            ) : null}
            <RecallWarning medicine={medicine} all="recall.counterAll" some="recall.counterSome" />
          </div>
        )
      })}
      <div className="card__facts">
        <span className="soft">
          <When at={reservation.reservedAt} />
        </span>
        {reservation.endsAt ? <TimeLeft until={reservation.endsAt} /> : null}
      </div>
      <div className="pair">
        <Button
          size="lg"
          disabled={isBusy}
          // Really off, the button would lose the keyboard.
          aria-disabled={isTooSoon || undefined}
          data-disabled={isTooSoon || undefined}
          onClick={() => {
            if (isTooSoon) return
            onDecide(reservation.id)
            setAside.mutate()
          }}
        >
          {t('staff.setAside')}
        </Button>
        <GlassMenu
          target={
            <Button size="lg" variant="default" disabled={isBusy}>
              {t('staff.cannotHold')}
            </Button>
          }
        >
          {HOLD_REASONS.map(({ reason, text }) => (
            <Menu.Item
              key={reason}
              onClick={() => {
                onDecide(reservation.id)
                decline.mutate(reason)
              }}
            >
              {t(text)}
            </Menu.Item>
          ))}
        </GlassMenu>
      </div>
      <ErrorNotice error={setAside.error ?? decline.error} />
    </article>
  )
}
