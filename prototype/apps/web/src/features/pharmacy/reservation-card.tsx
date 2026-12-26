import { Button } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { Quantity } from '@/components/quantity'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import { useSetAside } from './use-pharmacy'

import type { PharmacyReservation } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface ReservationCardProps {
  readonly pharmacyId: string
  readonly reservation: PharmacyReservation
}

/** A reserved medicine that has to be taken from the shelf now. */
export function ReservationCard({ pharmacyId, reservation }: ReservationCardProps): ReactNode {
  const { t } = useTexts()
  const setAside = useSetAside(pharmacyId, reservation.id)
  return (
    <article className="card">
      <MedicineName medicine={reservation.medicine} size={72} />
      <div className="card__facts">
        <Quantity packs={reservation.packs} size={44} />
        <span className="soft">{time(reservation.reservedAt)}</span>
      </div>
      <Button size="lg" loading={setAside.isPending} onClick={() => setAside.mutate()}>
        {t('staff.setAside')}
      </Button>
      <ErrorNotice error={setAside.error} />
    </article>
  )
}
