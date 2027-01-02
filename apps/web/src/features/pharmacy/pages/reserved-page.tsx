import { Loader } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineList } from '@/components/medicine-list'
import { Page } from '@/components/page'
import { RecallWarning } from '@/components/recall-warning'
import { RollingNumber } from '@/components/rolling-number'
import { Section } from '@/components/section'
import { CallOff } from '@/features/pharmacy/components/call-off'
import { ParticipationNotice } from '@/features/pharmacy/components/participation'
import { ReservationCard } from '@/features/pharmacy/components/reservation-card'
import { useNextCard } from '@/features/pharmacy/hooks/use-next-card'
import {
  toSetAside,
  useEnded,
  useOwnName,
  useReservations,
} from '@/features/pharmacy/hooks/use-pharmacy'
import { useCurrentPharmacy } from '@/features/pharmacy/lib/current-pharmacy'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

const ENDED_TEXTS = {
  'collected': 'staff.handedOver',
  'cancelled': 'staff.cancelled',
  'declined': 'staff.declined',
  'lapsed': 'staff.lapsed',
  'expired': 'staff.expired',
  'called-off': 'staff.calledOff',
  'refused': 'staff.refused',
  'not-taken': 'staff.tookNothing',
  'stopped': 'staff.stopped',
} as const

export function ReservedPage(): ReactNode {
  const { t } = useTexts()
  const { id } = useCurrentPharmacy()
  const name = useOwnName()
  const reservations = useReservations(id)
  const ended = useEnded(id).data ?? []
  const pending = toSetAside(reservations.data ?? [])
  const { isTooSoon, decide, undecide } = useNextCard(pending)
  const ready = reservations.data?.filter(({ state }) => state === 'confirmed') ?? []
  return (
    <Page title={t('staff.reservations')}>
      <p className="soft lead">{name}</p>
      <ParticipationNotice pharmacyId={id} />
      <ErrorNotice error={reservations.error} />
      {reservations.isPending ? <Loader aria-label={t('app.loading')} /> : null}
      {reservations.data?.length === 0 ? (
        <div className="empty">
          <Icon name="reserved" size={44} />
          <p role="status">{t('staff.noReservations')}</p>
        </div>
      ) : null}
      {pending.length > 0 ? (
        <p className="tally" role="status">
          <span className="sr">{pending.length} </span>
          <RollingNumber value={pending.length} size={88} />
          <strong>{t('staff.toSetAside')}</strong>
        </p>
      ) : null}
      {pending.map((reservation) => (
        <ReservationCard
          key={reservation.id}
          pharmacyId={id}
          reservation={reservation}
          isTooSoon={isTooSoon}
          onDecide={decide}
          onUndecide={undecide}
        />
      ))}
      {ready.length > 0 ? (
        <Section title={t('staff.ready')}>
          <div className="rows">
            {ready.map(({ id: reservationId, medicines, reservedAt, endsAt }) => (
              <article key={reservationId} className="row enter">
                <MedicineList medicines={medicines} at={reservedAt}>
                  {endsAt ? <strong>{t('staff.keepUntil', { time: time(endsAt) })}</strong> : null}
                  <CallOff pharmacyId={id} reservationId={reservationId} />
                </MedicineList>
                {/* Below everything: beside the pictures there is no room for its words. */}
                {medicines.map(({ medicine }, index) => (
                  <RecallWarning
                    // Two names can mean the same medicine, so the place is the key.
                    // oxlint-disable-next-line react/no-array-index-key
                    key={index}
                    medicine={medicine}
                    all="recall.keepHere"
                    some="recall.counterSome"
                    isNamed={medicines.length > 1}
                  />
                ))}
              </article>
            ))}
          </div>
        </Section>
      ) : null}
      {ended.length > 0 ? (
        <Section title={t('staff.ended')}>
          <div className="rows">
            {ended.map(({ id: reservationId, medicines, state, endedAt }) => (
              <article key={reservationId} className="row enter" data-news={reservationId}>
                <MedicineList medicines={medicines} at={endedAt}>
                  <span className="verdict" data-good={state === 'collected'}>
                    <Icon name={state === 'collected' ? 'check' : 'close'} size={16} />
                    {t(ENDED_TEXTS[state])}
                  </span>
                  {medicines.map(({ medicine, isKeptBack }, index) =>
                    isKeptBack ? (
                      // Two names can mean the same medicine, so the place is the key.
                      // oxlint-disable-next-line react/no-array-index-key
                      <span key={index} className="soft">
                        <bdi>{medicine.name}</bdi> – {t('recall.stayed')}
                      </span>
                    ) : null,
                  )}
                </MedicineList>
              </article>
            ))}
          </div>
        </Section>
      ) : null}
    </Page>
  )
}
