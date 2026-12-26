import { medicineForm } from '@dawa/contracts'
import { Loader, Radio } from '@mantine/core'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { ChoiceMenu } from '@/components/choice-menu'
import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineName } from '@/components/medicine-name'
import { Page } from '@/components/page'
import { useTexts } from '@/lib/i18n'

import { AskDock } from './ask-dock'
import { Finder } from './finder'
import { search } from './search'
import { useMedicines } from './use-patient'

import type { MedicineForm } from '@dawa/contracts'
import type { ReactNode } from 'react'

export function FindPage(): ReactNode {
  const { t } = useTexts()
  const navigate = useNavigate()
  const medicines = useMedicines()
  const [text, setText] = useState('')
  const [form, setForm] = useState<MedicineForm | 'all'>('all')
  const [medicineId, setMedicineId] = useState('')
  const found = search(medicines.data ?? [], text).filter(
    (medicine) => form === 'all' || medicine.form === form,
  )
  return (
    <Page title={t('patient.choose')}>
      <p className="soft lead">{t('patient.private')}</p>
      <Finder
        text={text}
        onType={(next) => {
          setText(next)
          // Nothing stays chosen that the list may no longer show.
          setMedicineId('')
        }}
      />
      {medicines.isPending ? <Loader aria-label={t('app.loading')} /> : null}
      <ErrorNotice error={medicines.error} />
      {medicines.data ? (
        <>
          <div className="filter">
            <p className="soft" role="status">
              {t(found.length > 0 ? 'find.count' : 'find.none', { count: found.length })}
            </p>
            <ChoiceMenu
              label={t('find.form')}
              value={form}
              choices={[
                { value: 'all', label: t('find.allForms') },
                ...medicineForm.options.map((value) => ({ value, label: t(`form.${value}`) })),
              ]}
              onChoose={(next) => {
                setForm(next)
                setMedicineId('')
              }}
            />
          </div>
          <Radio.Group
            aria-label={t('patient.choose')}
            value={medicineId}
            onChange={setMedicineId}
            className="rows"
          >
            {found.map((medicine, index) => (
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
        </>
      ) : null}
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
