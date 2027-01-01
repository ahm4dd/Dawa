import { useState } from 'react'

import { ChoiceMenu } from '@/components/choice-menu'
import { ErrorNotice } from '@/components/error-notice'
import { LineName, shownOf } from '@/components/line-name'
import { RecallWarning } from '@/components/recall-warning'
import { When } from '@/components/when'
import { useChangeAnswer } from '@/features/pharmacy/hooks/use-pharmacy'
import { useTexts } from '@/lib/i18n'
import { isRecalled } from '@/lib/recalls'

import { ChooseMedicine } from './choose-medicine'
import { ChoosePacks } from './choose-packs'
import { Given } from './given'
import { useTakesPart } from './participation'

import type { Answer, LineAnswer, PharmacyRequest } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

const LISTED = [
  { value: 'available', text: 'staff.available' },
  { value: 'unavailable', text: 'staff.unavailable' },
] as const satisfies readonly { value: Answer; text: MessageKey }[]

const SOME = { value: 'partial', text: 'staff.some' } as const

/** For a typed name, "we have it" means that a pharmacist says which medicine it is (FR-RSP-014). */
const TYPED = [
  { value: 'alternative', text: 'staff.available' },
  { value: 'unlisted', text: 'staff.unlisted' },
  { value: 'unavailable', text: 'staff.unavailable' },
  { value: 'not-askable', text: 'staff.notAskable' },
] as const satisfies readonly { value: Answer; text: MessageKey }[]

interface AnsweredRowProps {
  readonly pharmacyId: string
  readonly request: PharmacyRequest
}

/** The answers that were given. Each menu shows one and can correct it (FR-RSP-011). */
export function AnsweredRow({ pharmacyId, request }: AnsweredRowProps): ReactNode {
  const { id, lines, askedAt } = request
  const change = useChangeAnswer(pharmacyId, id)
  const isFixed = !useTakesPart(pharmacyId) || change.isPending
  return (
    <article className="row answered enter">
      <div className="together">
        {lines.map((line) => (
          <AnsweredLine
            key={line.id}
            line={line}
            askedAt={askedAt}
            isFixed={isFixed}
            onChange={(next) => change.mutate(next)}
          />
        ))}
      </div>
      <ErrorNotice error={change.error} refused="error.answer" />
    </article>
  )
}

interface AnsweredLineProps {
  readonly line: PharmacyRequest['lines'][number]
  readonly askedAt: string
  readonly isFixed: boolean
  readonly onChange: (answer: LineAnswer) => void
}

function AnsweredLine({ line, askedAt, isFixed, onChange }: AnsweredLineProps): ReactNode {
  const { t } = useTexts()
  const [isChoosing, setIsChoosing] = useState(false)
  const { id: lineId, medicine, packs, answer, offered } = line
  const isMeant = answer === 'alternative' && offered !== null
  const isSome = answer === 'partial' && offered !== null
  const all = medicine ? (packs > 1 ? [LISTED[0], SOME, LISTED[1]] : LISTED) : TYPED
  // What was said before the recall stays in the menu, so that it shows what the patient was told.
  const choices = all.filter(
    ({ value }) => !isRecalled(medicine) || value === 'unavailable' || value === answer,
  )
  const Chooser = medicine ? ChoosePacks : ChooseMedicine
  return (
    <>
      <LineName line={line}>
        <span className="soft">
          {t('packs.count', { packs })} · <When at={askedAt} />
        </span>
        <Given line={line} />
        <span className="verdict" data-good={answer === 'available' || isMeant || isSome}>
          <ChoiceMenu<Answer>
            label={`${t('staff.changeAnswer')}, ${shownOf(line, t).name}`}
            value={answer ?? 'unavailable'}
            disabled={isFixed}
            choices={choices.map(({ value, text }) => ({ value, label: t(text) }))}
            onChoose={(next) =>
              next === 'alternative' || next === 'partial'
                ? setIsChoosing(true)
                : onChange({ lineId, answer: next })
            }
          />
        </span>
        {isMeant || isSome ? (
          <button
            type="button"
            className="text-button"
            disabled={isFixed}
            onClick={() => setIsChoosing(true)}
          >
            {t(isSome ? 'staff.changePacks' : 'staff.other')}
          </button>
        ) : null}
        {medicine && packs === 1 ? null : (
          <Chooser
            line={line}
            opened={isChoosing}
            onClose={() => setIsChoosing(false)}
            onChoose={({ answer: next }) => onChange(next)}
          />
        )}
      </LineName>
      {/* Beside the picture there is no room for its words. */}
      <RecallWarning medicine={offered?.medicine ?? medicine} />
    </>
  )
}
