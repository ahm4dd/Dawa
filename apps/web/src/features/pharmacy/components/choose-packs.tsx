import { Button } from '@mantine/core'
import { useState } from 'react'

import { LineName } from '@/components/line-name'
import { Sheet } from '@/components/sheet'
import { Stepper } from '@/components/stepper'
import { useTexts } from '@/lib/i18n'

import type { Choice } from './choose-medicine'
import type { PharmacyRequest } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface ChoosePacksProps {
  readonly line: PharmacyRequest['lines'][number]
  /** What is marked already and not sent yet. */
  readonly marked?: Choice | undefined
  readonly opened: boolean
  readonly onClose: () => void
  readonly onChoose: (choice: Choice) => void
}

/** The pharmacy has the medicine, but fewer packs than the patient asked for (FR-RSP-002). */
export function ChoosePacks({
  line,
  marked,
  opened,
  onClose,
  onChoose,
}: ChoosePacksProps): ReactNode {
  const { t } = useTexts()
  return (
    <Sheet title={t('staff.canGive')} opened={opened} onClose={onClose}>
      <Chooser
        line={line}
        marked={marked}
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

function Chooser({
  line,
  marked,
  onChoose,
}: Pick<ChoosePacksProps, 'line' | 'marked' | 'onChoose'>): ReactNode {
  const { t } = useTexts()
  const most = line.packs - 1
  const given = marked?.answer.answer === 'partial' ? marked.answer.packs : undefined
  const sent = line.answer === 'partial' ? line.offered?.packs : undefined
  const [packs, setPacks] = useState(given ?? sent ?? most)
  return (
    <div className="pickup">
      <LineName line={line} />
      <div className="wanted" role="group" aria-label={t('staff.canGive')}>
        <strong role="status">{t('packs.of', { packs, all: line.packs })}</strong>
        <Stepper packs={packs} most={most} onChange={setPacks} />
      </div>
      <p className="soft">{t('staff.someHow')}</p>
      <Button
        size="lg"
        className="pickup__done"
        onClick={() => onChoose({ answer: { lineId: line.id, answer: 'partial', packs } })}
      >
        {t('staff.answerSome', { packs })}
      </Button>
    </div>
  )
}
