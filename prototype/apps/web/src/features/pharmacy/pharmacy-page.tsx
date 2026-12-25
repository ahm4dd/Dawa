import { Text } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { useTexts } from '@/lib/i18n'
import { useLive } from '@/lib/use-live'

import { Pickup } from './pickup'
import { RequestCard } from './request-card'
import { ReservationCard } from './reservation-card'
import { pharmacyStream, useBoard, useReservations } from './use-pharmacy'

import type { PharmacyRef } from '@dawa/contracts'
import type { ReactNode } from 'react'

export function PharmacyPage({ pharmacy }: { readonly pharmacy: PharmacyRef }): ReactNode {
  const { t } = useTexts()
  const { connected, round } = useLive(pharmacyStream(pharmacy.id))
  return (
    <Page title={t('pharmacy.name', { number: pharmacy.number })} connected={connected}>
      <Board key={round} pharmacyId={pharmacy.id} />
    </Page>
  )
}

/** What needs an answer comes first. */
function Board({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const requests = useBoard(pharmacyId)
  const reservations = useReservations(pharmacyId)
  const sorted = requests.data?.toSorted(
    (a, b) => Number(a.answer !== null) - Number(b.answer !== null),
  )
  return (
    <>
      <ErrorNotice error={requests.error ?? reservations.error} />
      {reservations.data?.length ? (
        <Section title={t('staff.reservations')}>
          {reservations.data.map((reservation) => (
            <ReservationCard
              key={reservation.id}
              pharmacyId={pharmacyId}
              reservation={reservation}
            />
          ))}
        </Section>
      ) : null}
      <Section title={t('staff.requests')}>
        {sorted?.length === 0 ? <Text c="gray.7">{t('staff.noRequests')}</Text> : null}
        {sorted?.map((request) => (
          <RequestCard key={request.id} pharmacyId={pharmacyId} request={request} />
        ))}
      </Section>
      <Pickup pharmacyId={pharmacyId} />
    </>
  )
}
