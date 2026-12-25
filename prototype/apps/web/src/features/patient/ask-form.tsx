import { ActionIcon, Box, Button, Group, Radio, Stack, Text } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { useTexts } from '@/lib/i18n'

import { useAsk, useMedicines } from './use-patient'

import type { ReactNode } from 'react'

/** P-23. */
const MAX_PACKS = 10

interface AskFormProps {
  readonly onAsked: () => void
}

export function AskForm({ onAsked }: AskFormProps): ReactNode {
  const { t } = useTexts()
  const medicines = useMedicines()
  const ask = useAsk()
  const [medicineId, setMedicineId] = useState('')
  const [packs, setPacks] = useState(1)

  return (
    <>
      <Radio.Group value={medicineId} onChange={setMedicineId} label={t('patient.choose')}>
        <Stack gap="xs" mt="xs">
          {medicines.data?.map((medicine) => (
            <Radio.Card key={medicine.id} value={medicine.id} p="sm" aria-label={medicine.name}>
              <Group wrap="nowrap">
                <Radio.Indicator />
                <MedicineName medicine={medicine} />
              </Group>
            </Radio.Card>
          ))}
        </Stack>
      </Radio.Group>
      <ErrorNotice error={medicines.error} />
      <Box pos="sticky" bottom={0} bg="white" py="sm" style={{ zIndex: 1 }}>
        <Stack gap="xs">
          <Group justify="space-between" role="group" aria-label={t('patient.packs')}>
            <Text>{t('patient.packs')}</Text>
            <Group gap="sm">
              <ActionIcon
                variant="default"
                size={44}
                aria-label={t('patient.fewer')}
                disabled={packs === 1}
                onClick={() => setPacks(packs - 1)}
              >
                −
              </ActionIcon>
              <Text w={24} ta="center" fw={700} role="status">
                {packs}
              </Text>
              <ActionIcon
                variant="default"
                size={44}
                aria-label={t('patient.more')}
                disabled={packs === MAX_PACKS}
                onClick={() => setPacks(packs + 1)}
              >
                +
              </ActionIcon>
            </Group>
          </Group>
          <ErrorNotice error={ask.error} />
          <Button
            size="lg"
            fullWidth
            disabled={medicineId === ''}
            loading={ask.isPending}
            onClick={() => ask.mutate({ medicineId, packs }, { onSuccess: onAsked })}
          >
            {t('patient.ask')}
          </Button>
          <Text size="sm" c="gray.7" ta="center">
            {t('patient.private')}
          </Text>
        </Stack>
      </Box>
    </>
  )
}
