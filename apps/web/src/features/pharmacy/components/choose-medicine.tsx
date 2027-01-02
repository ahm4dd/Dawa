import { Button, Loader, Radio } from '@mantine/core'
import { useRef, useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { nameOf } from '@/components/line-name'
import { MedicineCard } from '@/components/medicine-card'
import { MedicineSearch } from '@/components/medicine-search'
import { Quantity } from '@/components/quantity'
import { RecallWarning } from '@/components/recall-warning'
import { Sheet } from '@/components/sheet'
import { Stepper } from '@/components/stepper'
import { useMedicine, useRecalledMedicines } from '@/hooks/use-medicines'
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
  const { data: recalled = [], error } = useRecalledMedicines()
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
          <MedicineSearch onFound={(id) => turnTo(id)} />
          <ErrorNotice error={error} />
          {/* The search does not find them, and "we have it" stands right below (H-05). */}
          {recalled.length > 0 ? (
            <div className="notice recall" data-kind="problem">
              <Icon name="warning" />
              <div>
                <strong>{t('recall.now')}</strong>
                {recalled.map(({ id, name, strength, officialForm }) => (
                  <bdi key={id}>{[name, strength, officialForm].filter(Boolean).join(' · ')}</bdi>
                ))}
              </div>
            </div>
          ) : null}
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
      <div role="status">
        <RecallWarning medicine={chosen} />
      </div>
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
