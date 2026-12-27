import { useMediaQuery } from '@mantine/hooks'
import { Outlet } from '@tanstack/react-router'
import { useState } from 'react'

import { Frame } from '@/components/frame'
import { Icon } from '@/components/icon'
import { Section } from '@/components/section'
import { Sheet } from '@/components/sheet'
import { TabBar } from '@/components/tab-bar'
import { PharmacyAlerts } from '@/features/pharmacy/components/pharmacy-alerts'
import { Pickup } from '@/features/pharmacy/components/pickup'
import { isToAnswer, useBoard, useReservations } from '@/features/pharmacy/hooks/use-pharmacy'
import { CurrentPharmacy } from '@/features/pharmacy/lib/current-pharmacy'
import { useLive } from '@/hooks/use-live'
import { useTexts } from '@/lib/i18n'

import type { PharmacyRef } from '@dawa/contracts'
import type { ReactNode } from 'react'

export function PharmacyApp({ pharmacy }: { readonly pharmacy: PharmacyRef }): ReactNode {
  const { t } = useTexts()
  const { connected, round } = useLive(`pharmacy:${pharmacy.id}`)
  const requests = useBoard(pharmacy.id).data ?? []
  const reservations = useReservations(pharmacy.id).data ?? []
  const [isPickupOpen, setIsPickupOpen] = useState(false)
  // The same width as in layout.css.
  const isWide = useMediaQuery('(min-width: 62em)', false, { getInitialValueInEffect: false })
  const base = `/pharmacy/${pharmacy.number}`
  return (
    <CurrentPharmacy value={pharmacy}>
      <Frame connected={connected} layout="work">
        <TabBar
          label={t('pharmacy.name', { number: pharmacy.number })}
          tabs={[
            {
              to: `${base}/requests`,
              label: t('staff.requests'),
              icon: 'requests',
              waiting: requests.filter((request) => isToAnswer(request)).length,
            },
            {
              to: `${base}/reserved`,
              label: t('staff.reservations'),
              icon: 'reserved',
              waiting: reservations.filter(({ state }) => state === 'pending').length,
            },
            { to: `${base}/settings`, label: t('staff.pharmacy'), icon: 'pharmacy' },
          ]}
          action={
            isWide ? null : (
              <button type="button" className="tabs__action" onClick={() => setIsPickupOpen(true)}>
                <Icon name="pickup" />
                <span className="tabs__label">{t('staff.pickup')}</span>
              </button>
            )
          }
        />
        <Outlet key={round} />
        <PharmacyAlerts />
        {isWide ? (
          <aside className="card side">
            <Section title={t('staff.pickup')}>
              <Pickup key={round} pharmacyId={pharmacy.id} />
            </Section>
          </aside>
        ) : (
          <Sheet
            title={t('staff.pickup')}
            opened={isPickupOpen}
            onClose={() => setIsPickupOpen(false)}
          >
            <Pickup key={round} pharmacyId={pharmacy.id} />
          </Sheet>
        )}
      </Frame>
    </CurrentPharmacy>
  )
}
