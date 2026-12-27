import { Loader, Radio } from '@mantine/core'
import { useLocation, useParams } from '@tanstack/react-router'
import { useEffect, useEffectEvent, useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { ExactForm } from '@/components/medicine-name'
import { MedicinePicture } from '@/components/medicine-picture'
import { Notice } from '@/components/notice'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { useLimits, useMedicine } from '@/features/patient/hooks/use-patient'
import { useChosen } from '@/features/patient/lib/chosen'
import { useFinding, withOpened } from '@/features/patient/lib/finding'
import { useTexts } from '@/lib/i18n'
import { wantsRest } from '@/lib/rest'

import type { Medicine, MedicineDetails, MedicineForm } from '@dawa/contracts'
import type { ReactNode } from 'react'

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** The brand by which a medicine was found. Not in the address, which may be written down. */
    brand?: string
  }
}

const formOf = ({ lines }: MedicineDetails, id: string): MedicineForm =>
  lines.find((line) => line.id === id)?.form ?? 'other'

/** Everything about one medicine, and the choice of the exact strength and form (FR-CAT-012). */
export function MedicinePage(): ReactNode {
  const { t } = useTexts()
  const { medicineId } = useParams({ from: '/patient/find/$medicineId' })
  const brand = useLocation({ select: ({ state }) => state.brand })
  const { data, error } = useMedicine(medicineId)
  const { opened, change } = useFinding()
  // The counter needs the limits as soon as it opens.
  useLimits()
  const remember = useEffectEvent((details: MedicineDetails) => {
    const form = formOf(details, medicineId)
    const next = { id: medicineId, title: details.title, form, ...(brand && { brand }) }
    change({ opened: withOpened(opened, next) })
  })
  useEffect(() => {
    if (data) remember(data)
  }, [data])
  return (
    <Page title={t('medicine.title')} back="/patient/find" returns>
      <ErrorNotice error={error} />
      {data ? (
        <Details key={medicineId} details={data} brand={brand} opened={formOf(data, medicineId)} />
      ) : null}
      {data || error ? null : <Loader aria-label={t('app.loading')} />}
    </Page>
  )
}

interface DetailsProps {
  readonly details: MedicineDetails
  readonly brand: string | undefined
  /** The form that the picture shows, the same as in the list of results. */
  readonly opened: MedicineForm
}

function Details({ details, brand, opened }: DetailsProps): ReactNode {
  const { t } = useTexts()
  const { title, lines, names, ingredientNames, areNamesChecked } = details
  const finding = useFinding()
  const forms = [...new Set(lines.map(({ form }) => form))]
  const [form, setForm] = useState<MedicineForm | 'all'>(() =>
    finding.form !== 'all' && forms.includes(finding.form) ? finding.form : 'all',
  )
  const { medicine: chosen, choose } = useChosen()
  const chosenId = chosen?.id ?? ''
  // On any other page there is nothing to count.
  useEffect(() => () => choose(null), [choose])
  useEffect(() => {
    // The bar grows over the lower part of the list.
    document
      .querySelector(`#medicine-${chosenId}`)
      ?.scrollIntoView({ block: 'nearest', behavior: wantsRest() ? 'instant' : 'smooth' })
  }, [chosenId])
  const shown = lines.filter((line) => form === 'all' || line.form === form)
  const ofBrand = brand ? shown.filter(({ brands }) => brands.includes(brand)) : []
  // Also while a filter hides all lines of the first group.
  const isOfBrand = brand !== undefined && lines.some(({ brands }) => brands.includes(brand))
  const others = shown.filter((line) => !ofBrand.includes(line))
  return (
    <>
      <div className="card about">
        <MedicinePicture medicine={{ name: title, form: opened }} size={60} />
        <div className="named__text">
          <strong>
            <bdi>{brand ?? title}</bdi>
          </strong>
          {brand ? (
            <span className="soft">
              {t('find.contains')} <bdi>{title}</bdi>
            </span>
          ) : null}
          {names.length > 0 ? <Names label={t('medicine.names')} names={names} /> : null}
          {ingredientNames.length > 0 ? (
            <Names label={t('find.contains')} names={ingredientNames} />
          ) : null}
          {areNamesChecked ? null : <span className="soft small">{t('medicine.unchecked')}</span>}
        </div>
      </div>
      {brand ? <Notice>{t('medicine.brand', { brand })}</Notice> : null}
      <p className="soft small">{t('medicine.prescription')}</p>
      {forms.length > 1 ? (
        <div className="kinds" role="group" aria-label={t('find.form')}>
          {(['all', ...forms] as const).map((value) => (
            <button
              key={value}
              type="button"
              className="kind"
              aria-pressed={form === value}
              onClick={() => {
                setForm(value)
                // Nothing stays chosen that the list no longer shows.
                choose(null)
              }}
            >
              {t(value === 'all' ? 'find.allForms' : `form.${value}`)}
            </button>
          ))}
        </div>
      ) : null}
      <Radio.Group
        aria-label={t('medicine.choose')}
        value={chosenId}
        onChange={(id) => choose(lines.find((line) => line.id === id) ?? null)}
        className="lines"
      >
        <Lines
          title={ofBrand.length > 0 && brand ? t('medicine.same', { brand }) : null}
          lines={ofBrand}
          medicine={title}
          first={ofBrand[0]?.id}
        />
        <Lines
          title={t(isOfBrand ? 'medicine.others' : 'medicine.choose')}
          lines={others}
          medicine={title}
          first={ofBrand.length > 0 ? undefined : others[0]?.id}
        />
      </Radio.Group>
    </>
  )
}

interface NamesProps {
  readonly label: string
  readonly names: readonly string[]
}

function Names({ label, names }: NamesProps): ReactNode {
  return (
    <span className="soft">
      {label}{' '}
      {names.map((name, index) => (
        <span key={name}>
          {index > 0 ? ' · ' : null}
          <bdi>{name}</bdi>
        </span>
      ))}
    </span>
  )
}

interface LinesProps {
  readonly title: string | null
  readonly lines: readonly Medicine[]
  /** What the page is called. */
  readonly medicine: string
  /** The line that the Tab key reaches while nothing is chosen. */
  readonly first: string | undefined
}

const plain = (name: string): string => name.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, '')

function Lines({ title, lines, medicine, first }: LinesProps): ReactNode {
  const { t } = useTexts()
  const { medicine: chosen } = useChosen()
  if (lines.length === 0) return null
  return (
    <Section title={title ?? ''}>
      <div className="rows">
        {lines.map((line) => {
          const { id, name, strength, officialForm, route } = line
          // The agency writes some strengths into the name, and some names differ a little.
          const isSameName = plain(name) === plain(medicine)
          return (
            <Radio.Card
              key={id}
              id={`medicine-${id}`}
              value={id}
              className="medicine"
              aria-label={[name, strength, t(`form.${line.form}`), officialForm, route]
                .filter(Boolean)
                .join(' ')}
              // One stop for the Tab key; the arrow keys move inside the list.
              tabIndex={id === chosen?.id || (!chosen && id === first) ? 0 : -1}
            >
              <MedicinePicture medicine={{ name: medicine, form: line.form }} size={44} />
              <span className="named__text">
                <strong>
                  <bdi>{strength || name}</bdi>
                </strong>
                <span className="soft">
                  <ExactForm medicine={line} />
                </span>
                {strength && !isSameName ? (
                  <span className="soft small">
                    <bdi>{name}</bdi>
                  </span>
                ) : null}
              </span>
              <span className="mark" aria-hidden="true">
                <Icon name="check" size={18} />
              </span>
            </Radio.Card>
          )
        })}
      </div>
    </Section>
  )
}
