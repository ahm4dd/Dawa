import { Badge, Button, Card, Group, Stack, Text } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import { useAnswer } from './use-pharmacy'

import type { PharmacyRequest } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface RequestCardProps {
  readonly pharmacyId: string
  readonly request: PharmacyRequest
}

export function RequestCard({ pharmacyId, request }: RequestCardProps): ReactNode {
  const { t } = useTexts()
  const answer = useAnswer(pharmacyId, request.id)
  return (
    <Card withBorder padding="sm" component="article">
      <Stack gap="sm">
        <Group justify="space-between" wrap="nowrap" align="start">
          <MedicineName medicine={request.medicine} packs={request.packs} />
          <Text size="sm" c="gray.7">
            {time(request.askedAt)}
          </Text>
        </Group>
        {request.answer ? (
          <Badge
            size="lg"
            tt="none"
            variant="light"
            color={request.answer === 'available' ? 'green' : 'gray'}
          >
            {t(`staff.${request.answer}`)}
          </Badge>
        ) : (
          <Group grow gap="xs">
            <Button
              size="md"
              px="xs"
              color="green"
              disabled={answer.isPending}
              onClick={() => answer.mutate('available')}
            >
              {t('staff.available')}
            </Button>
            <Button
              size="md"
              px="xs"
              variant="default"
              disabled={answer.isPending}
              onClick={() => answer.mutate('unavailable')}
            >
              {t('staff.unavailable')}
            </Button>
          </Group>
        )}
        <ErrorNotice error={answer.error} />
      </Stack>
    </Card>
  )
}
