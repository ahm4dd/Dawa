import { Button, Menu } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { GlassMenu } from '@/components/glass-menu'
import { MedicineName } from '@/components/medicine-name'
import { Quantity } from '@/components/quantity'
import { When } from '@/components/when'
import { useDecline, useSetAside } from '@/features/pharmacy/hooks/use-pharmacy'
import { useTexts } from '@/lib/i18n'

import type { PharmacyReservation } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** FR-RES-007. */
const REASONS = [
  { reason: 'out-of-stock', text: 'staff.outOfStock' },
  { reason: 'cannot-hold', text: 'staff.notNow' },
  { reason: 'other', text: 'staff.otherReason' },
] as const

interface ReservationCardProps {
  readonly pharmacyId: string
  readonly reservation: PharmacyReservation
}

/** A reserved medicine that has to be taken from the shelf now. */
export function ReservationCard({ pharmacyId, reservation }: ReservationCardProps): ReactNode {
  const { t } = useTexts()
  const setAside = useSetAside(pharmacyId, reservation.id)
  const decline = useDecline(pharmacyId, reservation.id)
  const isBusy = setAside.isPending || decline.isPending
  return (
    <article className="card">
      {/* All of them or none: the patient comes once for everything (FR-RES-001). */}
      {reservation.medicines.map(({ medicine, packs }, index) => (
        // Two names can mean the same medicine, so the place is the key.
        // oxlint-disable-next-line react/no-array-index-key
        <div key={index} className="item">
          <MedicineName medicine={medicine} size={72} />
          <Quantity packs={packs} size={44} />
        </div>
      ))}
      <div className="card__facts">
        <span className="soft">
          <When at={reservation.reservedAt} />
        </span>
      </div>
      <div className="pair">
        <Button size="lg" disabled={isBusy} onClick={() => setAside.mutate()}>
          {t('staff.setAside')}
        </Button>
        <GlassMenu
          target={
            <Button size="lg" variant="default" disabled={isBusy}>
              {t('staff.cannotHold')}
            </Button>
          }
        >
          {REASONS.map(({ reason, text }) => (
            <Menu.Item key={reason} onClick={() => decline.mutate(reason)}>
              {t(text)}
            </Menu.Item>
          ))}
        </GlassMenu>
      </div>
      <ErrorNotice error={setAside.error ?? decline.error} />
    </article>
  )
}
