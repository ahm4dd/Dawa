import { Alert, Button, Card, Group, Loader, Progress, Stack, Text } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { Section } from '@/components/section'
import { useTexts } from '@/lib/i18n'

import { useReserve } from './use-patient'

import type { PatientRequest, PatientReservation } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface RequestStatusProps {
  readonly request: PatientRequest
  readonly reservation: PatientReservation | undefined
  readonly onAskAgain: () => void
}

export function RequestStatus({ request, reservation, onAskAgain }: RequestStatusProps): ReactNode {
  const { t } = useTexts()
  const { asked, answered } = request.progress
  const nobodyHasIt = answered === asked && request.offers.length === 0
  return (
    <>
      <Card withBorder>
        <MedicineName medicine={request.medicine} packs={request.packs} />
      </Card>
      {reservation ? (
        <ReservationStatus reservation={reservation} />
      ) : (
        <>
          <Stack gap={6}>
            <Text role="status">{t('patient.progress', { asked, answered })}</Text>
            <Progress value={(answered / asked) * 100} aria-hidden />
          </Stack>
          {request.offers.length > 0 ? <Offers request={request} /> : null}
          {nobodyHasIt ? <Alert color="gray">{t('patient.none')}</Alert> : null}
          {answered < asked ? <Waiting text={t('patient.waiting')} /> : null}
        </>
      )}
      {nobodyHasIt || reservation?.state === 'collected' ? (
        <Button size="lg" variant="light" onClick={onAskAgain}>
          {t('patient.again')}
        </Button>
      ) : null}
    </>
  )
}

function Waiting({ text }: { readonly text: string }): ReactNode {
  return (
    <Group gap="sm" wrap="nowrap">
      <Loader size="sm" aria-hidden />
      <Text c="gray.7">{text}</Text>
    </Group>
  )
}

function Offers({ request }: { readonly request: PatientRequest }): ReactNode {
  const { t } = useTexts()
  const reserve = useReserve()
  return (
    <Section title={t('patient.available')}>
      {request.offers.map(({ pharmacy }) => (
        <Card key={pharmacy.id} withBorder padding="sm">
          <Group justify="space-between" wrap="nowrap">
            <Text fw={600}>{t('pharmacy.name', { number: pharmacy.number })}</Text>
            <Button
              size="md"
              disabled={reserve.isPending}
              aria-label={`${t('patient.reserve')}: ${t('pharmacy.name', { number: pharmacy.number })}`}
              onClick={() => reserve.mutate({ requestId: request.id, pharmacyId: pharmacy.id })}
            >
              {t('patient.reserve')}
            </Button>
          </Group>
        </Card>
      ))}
      <ErrorNotice error={reserve.error} />
    </Section>
  )
}

function ReservationStatus({
  reservation,
}: {
  readonly reservation: PatientReservation
}): ReactNode {
  const { t } = useTexts()
  const { state, pharmacy, pickupCode } = reservation
  return (
    <Section title={t('pharmacy.name', { number: pharmacy.number })}>
      <div role="status">
        {state === 'pending' ? <Waiting text={t('patient.pending')} /> : null}
        {state === 'confirmed' ? (
          <Card withBorder ta="center" bg="cyan.0">
            <Text fw={600}>{t('patient.confirmed')}</Text>
            <Text mt="sm">{t('patient.code')}</Text>
            <Text dir="ltr" fz={40} fw={700} ff="monospace" lts={6} data-testid="pickup-code">
              {pickupCode}
            </Text>
            <Text size="sm">{t('patient.show')}</Text>
          </Card>
        ) : null}
        {state === 'collected' ? (
          <Alert color="green" title={`✓ ${t('patient.collected')}`} />
        ) : null}
      </div>
    </Section>
  )
}
