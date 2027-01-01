import { medicineForm } from '@dawa/contracts'
import { Loader } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { Link } from '@tanstack/react-router'

import { ChoiceMenu } from '@/components/choice-menu'
import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { shownOf } from '@/components/line-name'
import { ShortNames } from '@/components/medicine-list'
import { MedicinePicture } from '@/components/medicine-picture'
import { Notice } from '@/components/notice'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { Finder } from '@/features/patient/components/finder'
import { useFinding } from '@/features/patient/lib/finding'
import { useWanted } from '@/features/patient/lib/wanted'
import { countText, TYPING_MS, useMedicines } from '@/hooks/use-medicines'
import { useTexts } from '@/lib/i18n'

import type { FoundMedicine, FoundMedicines } from '@dawa/contracts'
import type { ReactNode } from 'react'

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
  // Still the answer to what was typed before.
  const isOld = isPlaceholderData || asked !== text
  return (
    <Page title={t('patient.choose')}>
      <p className="soft lead">{t('patient.private')}</p>
      <Finder
        label={t('find.search')}
        text={text}
        onType={(next) =>
          // A filter that nobody sees would hide what is searched next.
          change({ text: next, ...(next.trim() === '' && { form: 'all' }) })
        }
      />
      <OwnList />
      <ErrorNotice error={error} />
      {isEmpty ? <BeforeTyping /> : null}
      {!isEmpty && !found && !error ? <Loader aria-label={t('app.loading')} /> : null}
      <Results found={found} isOld={isOld} />
      {found && !found.isControlled ? <ByName /> : null}
    </Page>
  )
}

/** The official list is not complete, so a name can be asked for too (FR-REQ-017). */
function ByName(): ReactNode {
  const { t } = useTexts()
  return (
    <Link to="/patient/find/typed" className="row">
      <Icon name="requests" size={28} />
      <span className="named__text">
        <strong>{t('typed.ask')}</strong>
        <span className="soft">{t('typed.askWhy')}</span>
      </span>
      <Icon name="next" size={20} />
    </Link>
  )
}

/** The way back to the medicines that were chosen for the same question. */
function OwnList(): ReactNode {
  const { t } = useTexts()
  const { list } = useWanted()
  const [first] = list
  return first ? (
    <div className="rows">
      <Link to="/patient/list" className="row">
        <MedicinePicture medicine={shownOf(first, t)} size={44} />
        <span className="named__text">
          <strong>{t('list.title')}</strong>
          <span className="soft">
            <ShortNames medicines={list.map((each) => shownOf(each, t))} />
          </span>
        </span>
        <Icon name="next" size={20} />
      </Link>
    </div>
  ) : null
}

function BeforeTyping(): ReactNode {
  const { t } = useTexts()
  const { opened, change } = useFinding()
  return (
    <>
      <Notice role="none">{t('ask.emergency')}</Notice>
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

interface ResultsProps {
  readonly found: FoundMedicines | undefined
  readonly isOld: boolean
}

/** The two places for messages are always there, so that a screen reader hears what comes. */
function Results({ found, isOld }: ResultsProps): ReactNode {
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
          <Rows medicines={medicines} isOld={isOld} />
        </Section>
      ) : (
        <Rows medicines={medicines} isOld={isOld} />
      )}
    </>
  )
}

interface RowsProps {
  readonly medicines: readonly FoundMedicine[]
  readonly isOld: boolean
}

function Rows({ medicines, isOld }: RowsProps): ReactNode {
  const shown = medicines.map(({ brand, title }) => brand ?? title)
  return medicines.length === 0 ? null : (
    <div className="rows" aria-busy={isOld}>
      {medicines.map((medicine, index) => (
        <Result
          key={`${medicine.id} ${medicine.brand}`}
          medicine={medicine}
          isAlike={shown.indexOf(shown[index] ?? '') !== shown.lastIndexOf(shown[index] ?? '')}
        />
      ))}
    </div>
  )
}

interface ResultProps {
  readonly medicine: FoundMedicine
  /** Another row has the same name, so the strength has to tell them apart. */
  readonly isAlike: boolean
}

/** The name that was typed in large letters, and below it why this medicine was found. */
function Result({ medicine, isAlike }: ResultProps): ReactNode {
  const { t } = useTexts()
  const { id, title, brand, knownAs, ingredient, forms, lines, strength, name } = medicine
  // The agency writes some amounts only into the name.
  const exact = strength || (name.toLowerCase() === title.toLowerCase() ? '' : name)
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
        {ingredient ? (
          <span className="soft">
            {t('find.contains')} <bdi>{ingredient}</bdi>
          </span>
        ) : null}
        <span className="soft result__kinds">
          {forms.map((form) => t(`form.${form}`)).join(' · ')}
          {' · '}
          {(lines === 1 || isAlike) && exact ? <bdi>{exact}</bdi> : null}
          {lines > 1 && isAlike && exact ? ' · ' : null}
          {lines > 1 || !exact ? t('find.kinds', { count: lines }) : null}
        </span>
      </span>
      <Icon name="next" size={20} />
    </Link>
  )
}
