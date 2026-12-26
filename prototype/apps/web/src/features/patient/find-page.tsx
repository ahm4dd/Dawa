import { Loader, Radio } from '@mantine/core'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineName } from '@/components/medicine-name'
import { Page } from '@/components/page'
import { useTexts } from '@/lib/i18n'

import { AskDock } from './ask-dock'
import { useMedicines } from './use-patient'

import type { ReactNode } from 'react'

export function FindPage(): ReactNode {
  const { t } = useTexts()
  const navigate = useNavigate()
  const medicines = useMedicines()
  const [medicineId, setMedicineId] = useState('')
  return (
    <Page title={t('patient.choose')}>
      <p className="soft lead">{t('patient.private')}</p>
      {medicines.isPending ? <Loader aria-label={t('app.loading')} /> : null}
      <ErrorNotice error={medicines.error} />
      <Radio.Group
        aria-label={t('patient.choose')}
        value={medicineId}
        onChange={setMedicineId}
        className="rows"
      >
        {medicines.data?.map((medicine, index) => (
          <Radio.Card
            key={medicine.id}
            value={medicine.id}
            className="medicine"
            aria-label={medicine.name}
            // One stop for the Tab key; the arrow keys move inside the list.
            tabIndex={medicine.id === medicineId || (!medicineId && index === 0) ? 0 : -1}
          >
            <MedicineName medicine={medicine} />
            <span className="mark" aria-hidden="true">
              <Icon name="check" size={18} />
            </span>
          </Radio.Card>
        ))}
      </Radio.Group>
      {medicineId ? (
        <AskDock
          medicineId={medicineId}
          onClose={() => setMedicineId('')}
          onAsked={(requestId) =>
            void navigate({ to: '/patient/activity/$requestId', params: { requestId } })
          }
        />
      ) : null}
    </Page>
  )
}
