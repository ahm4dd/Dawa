import { Badge, Button, Card, Group, Stack, Text } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import { useSetAside } from './use-pharmacy'

import type { PharmacyReservation } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface ReservationCardProps {
  readonly pharmacyId: string
  readonly reservation: PharmacyReservation
}

export function ReservationCard({ pharmacyId, reservation }: ReservationCardProps): ReactNode {
  const { t } = useTexts()
  const setAside = useSetAside(pharmacyId, reservation.id)
  const pending = reservation.state === 'pending'
  return (
    <Card withBorder padding="sm" component="article" bg={pending ? 'cyan.0' : 'white'}>
      <Stack gap="sm">
        <Group justify="space-between" wrap="nowrap" align="start">
          <MedicineName medicine={reservation.medicine} packs={reservation.packs} />
          <Text size="sm" c="gray.7">
            {time(reservation.reservedAt)}
          </Text>
        </Group>
        {pending ? (
          <Button size="md" loading={setAside.isPending} onClick={() => setAside.mutate()}>
            {t('staff.setAside')}
          </Button>
        ) : (
          <Badge size="lg" variant="light" color="green" tt="none">
            {t('staff.isSetAside')}
          </Badge>
        )}
        <ErrorNotice error={setAside.error} />
      </Stack>
    </Card>
  )
}
