import { medicineList } from '@dawa/contracts'
import { Card, Stack, Text } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'

import { MedicineName } from '@/components/medicine-name'
import { Page } from '@/components/page'
import { get } from '@/lib/api'
import { useTexts } from '@/lib/i18n'
import { useLive } from '@/lib/use-live'

import type { ReactNode } from 'react'

export function StartPage(): ReactNode {
  const { t } = useTexts()
  const { connected } = useLive('/v1/streams/public')
  const medicines = useQuery({
    queryKey: ['medicines'],
    queryFn: async () => get('/v1/medicines', medicineList),
  })
  return (
    <Page title={t('app.name')} connected={connected}>
      <Text>{t('start.medicines')}</Text>
      <Stack gap="xs">
        {medicines.data?.map((medicine) => (
          <Card key={medicine.id} withBorder padding="sm">
            <MedicineName medicine={medicine} />
          </Card>
        ))}
      </Stack>
    </Page>
  )
}
