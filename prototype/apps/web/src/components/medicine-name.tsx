import { Text } from '@mantine/core'

import { useTexts } from '@/lib/i18n'

import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface MedicineNameProps {
  readonly medicine: Medicine
  readonly packs?: number
}

/** Latin names keep their own direction inside Kurdish and Arabic text (NFR-LOC-02). */
export function MedicineName({ medicine, packs }: MedicineNameProps): ReactNode {
  const { t } = useTexts()
  return (
    <div>
      <Text fw={600}>
        <bdi>{medicine.name}</bdi>
      </Text>
      <Text size="sm" c="gray.7">
        <bdi>{medicine.strength}</bdi> · {t(`form.${medicine.form}`)}
        {packs === undefined ? null : (
          <>
            {' · '}
            <Text span fw={700} c="dark.8">
              {t('packs.count', { packs })}
            </Text>
          </>
        )}
      </Text>
    </div>
  )
}
