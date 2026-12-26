import { medicineForm } from '@dawa/contracts'
import { Loader, Radio } from '@mantine/core'
import { useEffect, useState } from 'react'

import { ChoiceMenu } from '@/components/choice-menu'
import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineName } from '@/components/medicine-name'
import { Page } from '@/components/page'
import { useTexts } from '@/lib/i18n'
import { wantsRest } from '@/lib/rest'

import { useChosen } from './chosen'
import { Finder } from './finder'
import { search } from './search'
import { useMedicines } from './use-patient'

import type { MedicineForm } from '@dawa/contracts'
import type { ReactNode } from 'react'

export function FindPage(): ReactNode {
  const { t } = useTexts()
  const medicines = useMedicines()
  const [text, setText] = useState('')
  const [form, setForm] = useState<MedicineForm | 'all'>('all')
  const { medicineId, choose } = useChosen()
  // On any other page there is nothing to count.
  useEffect(() => () => choose(''), [choose])
  useEffect(() => {
    // The bar grows over the lower part of the list.
    document
      .querySelector(`#medicine-${medicineId}`)
      ?.scrollIntoView({ block: 'nearest', behavior: wantsRest() ? 'instant' : 'smooth' })
  }, [medicineId])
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
          choose('')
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
                choose('')
              }}
            />
          </div>
          <Radio.Group
            aria-label={t('patient.choose')}
            value={medicineId}
            onChange={choose}
            className="rows"
          >
            {found.map((medicine, index) => (
              <Radio.Card
                key={medicine.id}
                id={`medicine-${medicine.id}`}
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
    </Page>
  )
}
