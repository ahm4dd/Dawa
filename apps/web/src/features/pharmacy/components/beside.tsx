import { useLocation } from '@tanstack/react-router'

import { Section } from '@/components/section'
import { Pickup } from '@/features/pharmacy/components/pickup'
import { ReservationCard } from '@/features/pharmacy/components/reservation-card'
import { useNextCard } from '@/features/pharmacy/hooks/use-next-card'
import { toSetAside, useReservations } from '@/features/pharmacy/hooks/use-pharmacy'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** On a computer: what the counter needs, whatever page is open. The pickup never moves. */
export function Beside({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const isShownAnyway = useLocation({ select: ({ pathname }) => pathname.endsWith('/reserved') })
  const waiting = toSetAside(useReservations(pharmacyId).data ?? [])
  const { isTooSoon, decide, undecide } = useNextCard(isShownAnyway ? [] : waiting)
  return (
    <aside className="side">
      <div className="card">
        <Section title={t('staff.pickup')}>
          <Pickup pharmacyId={pharmacyId} />
        </Section>
      </div>
      {waiting.length > 0 && !isShownAnyway ? (
        <Section title={t('staff.asideCount', { count: waiting.length })}>
          {waiting.map((reservation) => (
            <ReservationCard
              key={reservation.id}
              pharmacyId={pharmacyId}
              reservation={reservation}
              isTooSoon={isTooSoon}
              onDecide={decide}
              onUndecide={undecide}
            />
          ))}
        </Section>
      ) : null}
    </aside>
  )
}
