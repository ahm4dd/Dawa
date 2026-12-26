import { Loader } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineName } from '@/components/medicine-name'
import { Page } from '@/components/page'
import { RollingNumber } from '@/components/rolling-number'
import { Section } from '@/components/section'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import { useCurrentPharmacy } from './current-pharmacy'
import { ReservationCard } from './reservation-card'
import { useEnded, useReservations } from './use-pharmacy'

import type { ReactNode } from 'react'

export function ReservedPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const reservations = useReservations(id)
  const ended = useEnded(id).data ?? []
  const pending = reservations.data?.filter(({ state }) => state === 'pending') ?? []
  const ready = reservations.data?.filter(({ state }) => state === 'confirmed') ?? []
  return (
    <Page title={t('staff.reservations')}>
      <p className="soft lead">{t('pharmacy.name', { number })}</p>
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
        <ReservationCard key={reservation.id} pharmacyId={id} reservation={reservation} />
      ))}
      {ready.length > 0 ? (
        <Section title={t('staff.ready')}>
          <div className="rows">
            {ready.map(({ id: reservationId, medicine, packs, reservedAt }) => (
              <article key={reservationId} className="row enter">
                <MedicineName medicine={medicine}>
                  <span className="soft">
                    {t('packs.count', { packs })} · {time(reservedAt)}
                  </span>
                </MedicineName>
              </article>
            ))}
          </div>
        </Section>
      ) : null}
      {ended.length > 0 ? (
        <Section title={t('staff.ended')}>
          <div className="rows">
            {ended.map(({ id: reservationId, medicine, packs, state, endedAt }) => (
              <article key={reservationId} className="row enter">
                <MedicineName medicine={medicine}>
                  <span className="soft">
                    {t('packs.count', { packs })} · {time(endedAt)}
                  </span>
                  <span className="verdict">
                    <Icon name="close" size={16} />
                    {t(state === 'cancelled' ? 'staff.cancelled' : 'staff.declined')}
                  </span>
                </MedicineName>
              </article>
            ))}
          </div>
        </Section>
      ) : null}
    </Page>
  )
}
