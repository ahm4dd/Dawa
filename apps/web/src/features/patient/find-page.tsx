import { medicineForm } from '@dawa/contracts'
import { Loader } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { Link } from '@tanstack/react-router'

import { ChoiceMenu } from '@/components/choice-menu'
import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicinePicture } from '@/components/medicine-picture'
import { Notice } from '@/components/notice'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { useTexts } from '@/lib/i18n'

import { Finder } from './finder'
import { useFinding } from './finding'
import { useMedicines } from './use-patient'

import type { FoundMedicine, FoundMedicines } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

const countText = (total: number, shown: number): MessageKey => {
  if (total === 0) return 'find.none'
  return total > shown ? 'find.more' : 'find.count'
}

/** Short enough to feel immediate, long enough not to ask for every letter. */
const TYPING_MS = 180

/** Search as people know medicines: by the name on the box, in any of the three languages. */
export function FindPage(): ReactNode {
  const { t } = useTexts()
  const { text, form, change } = useFinding()
  const [asked] = useDebouncedValue(text, TYPING_MS)
  const isEmpty = text.trim() === ''
  const { data, error, isPlaceholderData } = useMedicines(asked, form)
  // While the first answer is on its way, there is only the answer to an empty question.
  const isWaiting = !data || asked.trim() === '' || (isPlaceholderData && data.total === 0)
  const found = isEmpty || isWaiting ? undefined : data
  return (
    <Page title={t('patient.choose')}>
      <p className="soft lead">{t('patient.private')}</p>
      <Finder
        text={text}
        onType={(next) =>
          // A filter that nobody sees would hide what is searched next.
          change({ text: next, ...(next.trim() === '' && { form: 'all' }) })
        }
      />
      <ErrorNotice error={error} />
      {isEmpty ? <BeforeTyping /> : null}
      {!isEmpty && !found && !error ? <Loader aria-label={t('app.loading')} /> : null}
      <Results found={found} />
    </Page>
  )
}

function BeforeTyping(): ReactNode {
  const { t } = useTexts()
  const { opened, change } = useFinding()
  return (
    <>
      <div className="empty">
        <Icon name="find" size={44} />
        <p>{t('find.how')}</p>
      </div>
      {opened.length > 0 ? (
        <Section title={t('find.opened')}>
          <div className="rows">
            {opened.map(({ id, title, brand, form }) => (
              <Link
                key={`${id} ${brand}`}
                to="/patient/find/$medicineId"
                params={{ medicineId: id }}
                state={{ ...(brand && { brand }) }}
                className="row"
              >
                <MedicinePicture medicine={{ name: title, form }} size={38} />
                <span className="row__label">
                  <bdi>{brand ?? title}</bdi>
                </span>
                <Icon name="next" size={20} />
              </Link>
            ))}
          </div>
          <p className="soft small">
            {t('find.notStored')}{' '}
            <button type="button" className="text-button" onClick={() => change({ opened: [] })}>
              {t('find.forget')}
            </button>
          </p>
        </Section>
      ) : null}
    </>
  )
}

/** The two places for messages are always there, so that a screen reader hears what comes. */
function Results({ found }: { readonly found: FoundMedicines | undefined }): ReactNode {
  const { t } = useTexts()
  const { form, change } = useFinding()
  const { total = 0, medicines = [], areSimilar = false, isControlled = false } = found ?? {}
  const isList = found !== undefined && !isControlled
  return (
    <>
      <div className="hint" role="status">
        {isControlled ? (
          <Notice role="none" kind="problem">
            {t('find.controlled')}
          </Notice>
        ) : null}
        {areSimilar ? <Notice role="none">{t('find.similar')}</Notice> : null}
      </div>
      <div className="filter">
        <p className="soft" role="status">
          {isList
            ? t(countText(total, medicines.length), { count: total, shown: medicines.length })
            : null}
        </p>
        {isList ? (
          <ChoiceMenu
            label={t('find.form')}
            value={form}
            choices={[
              { value: 'all', label: t('find.allForms') },
              ...medicineForm.options.map((value) => ({ value, label: t(`form.${value}`) })),
            ]}
            onChoose={(next) => change({ form: next })}
          />
        ) : null}
      </div>
      {areSimilar ? (
        <Section title={t('find.didYouMean')}>
          <Rows medicines={medicines} />
        </Section>
      ) : (
        <Rows medicines={medicines} />
      )}
    </>
  )
}

function Rows({ medicines }: { readonly medicines: readonly FoundMedicine[] }): ReactNode {
  return medicines.length === 0 ? null : (
    <div className="rows">
      {medicines.map((medicine) => (
        <Result key={`${medicine.id} ${medicine.brand}`} medicine={medicine} />
      ))}
    </div>
  )
}

/** The name that was typed in large letters, and below it why this medicine was found. */
function Result({ medicine }: { readonly medicine: FoundMedicine }): ReactNode {
  const { t } = useTexts()
  const { id, title, brand, knownAs, forms, lines, strength } = medicine
  return (
    <Link
      to="/patient/find/$medicineId"
      params={{ medicineId: id }}
      state={{ ...(brand && { brand }) }}
      className="row result"
    >
      <MedicinePicture medicine={{ name: title, form: medicine.form }} size={44} />
      <span className="named__text">
        <strong>
          <bdi>{brand ?? title}</bdi>
        </strong>
        {brand ? (
          <span className="soft">
            {t('find.contains')} <bdi>{title}</bdi>
          </span>
        ) : null}
        {knownAs ? (
          <span className="soft">
            <bdi>{knownAs}</bdi>
          </span>
        ) : null}
        <span className="soft result__kinds">
          {forms.map((form) => t(`form.${form}`)).join(' · ')}
          {' · '}
          {/* With one line only, the strength tells two medicines with the same name apart. */}
          {lines === 1 && strength ? <bdi>{strength}</bdi> : t('find.kinds', { count: lines })}
        </span>
      </span>
      <Icon name="next" size={20} />
    </Link>
  )
}
