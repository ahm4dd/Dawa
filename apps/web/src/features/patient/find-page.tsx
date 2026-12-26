import { medicineForm } from '@dawa/contracts'
import { Loader, Radio } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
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
import { useMedicines } from './use-patient'

import type { FoundMedicines, MedicineForm } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

/** What a person must know before choosing from the list. */
function noticeFor({ medicines, areSimilar, isControlled }: FoundMedicines): MessageKey | null {
  if (isControlled) return 'find.controlled'
  if (areSimilar) return 'find.similar'
  return medicines[0]?.brand ? 'find.brand' : null
}

const countText = (total: number, shown: number): MessageKey => {
  if (total === 0) return 'find.none'
  return total > shown ? 'find.more' : 'find.count'
}

/** Short enough to feel immediate, long enough not to ask for every letter. */
const TYPING_MS = 180

export function FindPage(): ReactNode {
  const { t } = useTexts()
  const [text, setText] = useState('')
  const [form, setForm] = useState<MedicineForm | 'all'>('all')
  const [asked] = useDebouncedValue(text, TYPING_MS)
  const medicines = useMedicines(asked, form)
  const { medicine: chosen, choose } = useChosen()
  const medicineId = chosen?.id ?? ''
  // On any other page there is nothing to count.
  useEffect(() => () => choose(null), [choose])
  useEffect(() => {
    // The bar grows over the lower part of the list.
    document
      .querySelector(`#medicine-${medicineId}`)
      ?.scrollIntoView({ block: 'nearest', behavior: wantsRest() ? 'instant' : 'smooth' })
  }, [medicineId])
  const { total = 0, medicines: found = [], isControlled = false } = medicines.data ?? {}
  const notice = medicines.data ? noticeFor(medicines.data) : null
  return (
    <Page title={t('patient.choose')}>
      <p className="soft lead">{t('patient.private')}</p>
      <Finder
        text={text}
        onType={(next) => {
          setText(next)
          // Nothing stays chosen that the list may no longer show.
          choose(null)
        }}
      />
      {medicines.isPending ? <Loader aria-label={t('app.loading')} /> : null}
      <ErrorNotice error={medicines.error} />
      <p className="soft hint" role="status">
        {notice && t(notice)}
      </p>
      {medicines.data && !isControlled ? (
        <>
          <div className="filter">
            <p className="soft" role="status">
              {t(countText(total, found.length), { count: total, shown: found.length })}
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
                choose(null)
              }}
            />
          </div>
          <Radio.Group
            aria-label={t('patient.choose')}
            value={medicineId}
            onChange={(id) => choose(found.find((medicine) => medicine.id === id) ?? null)}
            className="rows"
          >
            {found.map((medicine, index) => (
              <Radio.Card
                key={medicine.id}
                id={`medicine-${medicine.id}`}
                value={medicine.id}
                className="medicine"
                aria-label={[
                  medicine.name,
                  medicine.strength,
                  medicine.officialForm,
                  medicine.route,
                  medicine.brand,
                ]
                  .filter(Boolean)
                  .join(' ')}
                // One stop for the Tab key; the arrow keys move inside the list.
                tabIndex={medicine.id === medicineId || (!medicineId && index === 0) ? 0 : -1}
              >
                <MedicineName medicine={medicine}>
                  {medicine.brand ? (
                    <span className="soft">
                      <bdi>{medicine.brand}</bdi>
                    </span>
                  ) : null}
                </MedicineName>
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
