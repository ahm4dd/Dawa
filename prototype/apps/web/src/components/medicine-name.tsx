import { Text } from '@mantine/core'

import { useTexts } from '@/lib/i18n'

import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** Latin names keep their own direction inside Kurdish and Arabic text (NFR-LOC-02). */
export function MedicineName({ medicine }: { readonly medicine: Medicine }): ReactNode {
  const { t } = useTexts()
  return (
    <div>
      <Text fw={600}>
        <bdi>{medicine.name}</bdi>
      </Text>
      <Text size="sm" c="dimmed">
        <bdi>{medicine.strength}</bdi> · {t(`form.${medicine.form}`)}
      </Text>
    </div>
  )
}
