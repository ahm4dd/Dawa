import { Button, Loader, Radio, TextInput } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useRef, useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { nameOf } from '@/components/line-name'
import { MedicineCard } from '@/components/medicine-card'
import { MedicinePicture } from '@/components/medicine-picture'
import { Quantity } from '@/components/quantity'
import { Sheet } from '@/components/sheet'
import { Stepper } from '@/components/stepper'
import { countText, TYPING_MS, useMedicine, useMedicines } from '@/hooks/use-medicines'
import { useTexts } from '@/lib/i18n'

import type { LineAnswer, Medicine, PharmacyRequest } from '@dawa/contracts'
import type { ReactNode } from 'react'

type Line = PharmacyRequest['lines'][number]

/** What the pharmacy says, and the medicine for this screen, which the answer only names. */
export interface Choice {
  readonly answer: LineAnswer
  readonly medicine?: Medicine
}

interface ChooseMedicineProps {
  readonly line: Line
  readonly opened: boolean
  readonly onClose: () => void
  readonly onChoose: (choice: Choice) => void
}

/**
 * The patient has typed a name, and the pharmacist says which medicine it is (FR-RSP-014). Nothing
 * is suggested: a wrong suggestion that somebody accepts in a hurry could harm a person (H-11).
 */
export function ChooseMedicine({
  line,
  opened,
  onClose,
  onChoose,
}: ChooseMedicineProps): ReactNode {
  const { t } = useTexts()
  return (
    <Sheet title={t('staff.choose')} opened={opened} onClose={onClose}>
      <Chooser
        line={line}
        onChoose={(choice) => {
          // It takes a moment to close, and a second tap must not answer again.
          if (!opened) return
          onClose()
          onChoose(choice)
        }}
      />
    </Sheet>
  )
}

function Chooser({ line, onChoose }: Pick<ChooseMedicineProps, 'line' | 'onChoose'>): ReactNode {
  const { t } = useTexts()
  const [foundId, setFoundId] = useState<string>()
  const wrote = useRef<HTMLParagraphElement>(null)
  /** The pressed button goes away with its page, so the focus needs a place that stays. */
  const turnTo = (id?: string): void => {
    wrote.current?.focus()
    setFoundId(id)
  }
  return (
    <div className="pickup">
      <p ref={wrote} tabIndex={-1}>
        <span className="soft">{t('staff.wrote')}</span>{' '}
        <strong>
          <bdi>{[nameOf(line, t), line.typed?.form].filter(Boolean).join(' ')}</bdi>
        </strong>
      </p>
      {foundId ? (
        <Exact
          key={foundId}
          medicineId={foundId}
          most={line.packs}
          onBack={() => turnTo()}
          onChoose={(medicine, packs) =>
            onChoose({
              answer: {
                lineId: line.id,
                answer: 'alternative',
                medicineId: medicine.id,
                packs,
              },
              medicine,
            })
          }
        />
      ) : (
        <>
          <p className="soft">{t('staff.chooseHow')}</p>
          <Search onFound={(id) => turnTo(id)} />
          {(['unlisted', 'not-askable'] as const).map((answer) => (
            <button
              key={answer}
              type="button"
              className="text-button"
              onClick={() => onChoose({ answer: { lineId: line.id, answer } })}
            >
              {t(answer === 'unlisted' ? 'staff.unlisted' : 'staff.notAskable')}
            </button>
          ))}
        </>
      )}
    </div>
  )
}

function Search({ onFound }: { readonly onFound: (id: string) => void }): ReactNode {
  const { t } = useTexts()
  const [text, setText] = useState('')
  const [asked] = useDebouncedValue(text.trim(), TYPING_MS)
  const { data, error, isPlaceholderData } = useMedicines(asked, 'all')
  const isOld = isPlaceholderData || asked !== text.trim()
  const { medicines = [], isControlled = false } = asked === '' ? {} : (data ?? {})
  return (
    <>
      <TextInput
        size="lg"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        dir={text ? 'auto' : undefined}
        classNames={{ input: 'field', label: 'field__label' }}
        label={t('find.search')}
        value={text}
        onChange={({ currentTarget }) => setText(currentTarget.value)}
      />
      <ErrorNotice error={error} />
      <p className="soft" role="status">
        {asked === '' || isOld
          ? null
          : isControlled
            ? t('staff.controlled')
            : t(countText(data?.total ?? 0, medicines.length), {
                count: data?.total ?? 0,
                shown: medicines.length,
              })}
      </p>
      {medicines.length > 0 && !isControlled ? (
        <div className="rows" aria-busy={isOld}>
          {medicines.map(({ id, title, brand, form, strength, name }) => (
            <button
              key={`${id} ${brand}`}
              type="button"
              className="row"
              onClick={() => onFound(id)}
            >
              <MedicinePicture medicine={{ name: title, form }} size={38} />
              <span className="named__text">
                <strong>
                  <bdi>{brand ?? title}</bdi>
                </strong>
                <span className="soft">
                  <bdi>{brand ? title : strength || name}</bdi>
                </span>
              </span>
              <Icon name="next" size={20} />
            </button>
          ))}
        </div>
      ) : null}
    </>
  )
}

interface ExactProps {
  readonly medicineId: string
  /** The patient does not need more. */
  readonly most: number
  readonly onBack: () => void
  readonly onChoose: (medicine: Medicine, packs: number) => void
}

/** The exact strength and form. None is chosen before the pharmacist has read them. */
function Exact({ medicineId, most, onBack, onChoose }: ExactProps): ReactNode {
  const { t } = useTexts()
  const { data, error } = useMedicine(medicineId)
  const [chosenId, setChosenId] = useState('')
  const [packs, setPacks] = useState(most)
  const chosen = data?.lines.find(({ id }) => id === chosenId)
  return (
    <>
      <ErrorNotice error={error} />
      {/* Before the long list: what stands here is what the patient can count on. */}
      {most > 1 ? (
        <div className="wanted" role="group" aria-label={t('staff.canGive')}>
          <span className="soft">{t('staff.canGive')}</span>
          <span role="status">
            <Quantity packs={packs} size={34} />
          </span>
          <Stepper packs={packs} most={most} onChange={setPacks} />
        </div>
      ) : null}
      {data ? (
        <Radio.Group
          aria-label={t('medicine.choose')}
          value={chosenId}
          onChange={setChosenId}
          className="lines"
        >
          <p>
            <strong>
              <bdi>{data.title}</bdi>
            </strong>
          </p>
          <div className="rows">
            {data.lines.map((each, index) => (
              <MedicineCard
                key={each.id}
                line={each}
                title={data.title}
                isStop={chosen ? each.id === chosenId : index === 0}
              />
            ))}
          </div>
        </Radio.Group>
      ) : error ? null : (
        <Loader aria-label={t('app.loading')} />
      )}
      <button type="button" className="text-button" onClick={onBack}>
        {t('staff.other')}
      </button>
      <Button
        size="lg"
        className="pickup__done"
        disabled={!chosen}
        onClick={() => chosen && onChoose(chosen, packs)}
      >
        {t('staff.answerThis')}
      </Button>
    </>
  )
}
