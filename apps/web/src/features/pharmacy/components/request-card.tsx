import { Button } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { LineName, nameOf } from '@/components/line-name'
import { Quantity } from '@/components/quantity'
import { RecallWarning } from '@/components/recall-warning'
import { Reference } from '@/components/reference'
import { TimeLeft } from '@/components/time-left'
import { When } from '@/components/when'
import { useAnswer } from '@/features/pharmacy/hooks/use-pharmacy'
import { useTexts } from '@/lib/i18n'
import { isRecalled } from '@/lib/recalls'

import { ChooseMedicine } from './choose-medicine'
import { ChoosePacks } from './choose-packs'

import type { Choice } from './choose-medicine'
import type { PharmacyRequest } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

const CHOICES = [
  { answer: 'available', text: 'staff.available' },
  { answer: 'unavailable', text: 'staff.unavailable' },
] as const

/** Fewer packs than asked for. With one pack there is nothing between "there" and "not there". */
const SOME = { answer: 'partial', text: 'staff.some' } as const

const ALL_TEXTS = { available: 'staff.allAvailable', unavailable: 'staff.noneAvailable' } as const

type Line = PharmacyRequest['lines'][number]

interface RequestCardProps {
  readonly pharmacyId: string
  readonly request: PharmacyRequest
}

/**
 * A question that waits for this pharmacy. One tap answers it if the same is true for all its
 * medicines. Otherwise each is marked, and then all answers are sent together (FR-RSP-004). For a
 * typed name, the pharmacist first says which medicine it is (FR-RSP-014), and with only some of the
 * packs, how many (FR-RSP-002).
 */
export function RequestCard({ pharmacyId, request }: RequestCardProps): ReactNode {
  const { t } = useTexts()
  const { lines } = request
  const send = useAnswer(pharmacyId, request.id)
  const [marked, setMarked] = useState<Readonly<Record<string, Choice>>>({})
  const [choosing, setChoosing] = useState<Line>()
  const [isChoosing, setIsChoosing] = useState(false)
  const choose = (line: Line): void => {
    setChoosing(line)
    setIsChoosing(true)
  }
  const answers = lines.flatMap(({ id }) => marked[id]?.answer ?? [])
  const isOne = lines.length === 1
  const typed = lines.find(({ medicine }) => !medicine)
  const hasRecalled = lines.some(({ medicine }) => isRecalled(medicine))
  const [only] = lines
  const Chooser = choosing?.medicine ? ChoosePacks : ChooseMedicine
  return (
    <article data-news={request.id} className="card">
      <p className="card__head soft">
        <Reference reference={request.reference} />
        <When at={request.askedAt} />
      </p>
      {lines.map((line) => (
        <div key={line.id} className="item">
          <LineName line={line} size={isOne ? 72 : 60} />
          <Quantity packs={line.packs} size={isOne ? 44 : 34} />
          <RecallWarning medicine={line.medicine} />
          {isOne && answers.length === 0 ? null : (
            <LineChoice
              line={line}
              choice={marked[line.id]}
              isBusy={send.isPending}
              onChoose={(choice) => setMarked({ ...marked, [line.id]: choice })}
              onLook={() => choose(line)}
            />
          )}
        </div>
      ))}
      <TimeLeft until={request.answerUntil} />
      {answers.length === 0 ? (
        <div className="pair">
          {isOne && typed ? (
            <Button size="lg" disabled={send.isPending} onClick={() => choose(typed)}>
              {t('staff.choose')}
            </Button>
          ) : null}
          {/* Nobody can say "all" about a name before a pharmacist has said what it is, or about a
              recalled medicine. */}
          {CHOICES.filter(({ answer }) => (!typed && !hasRecalled) || answer === 'unavailable').map(
            ({ answer, text }) => (
              <Button
                key={answer}
                size="lg"
                variant={answer === 'available' ? 'filled' : 'default'}
                disabled={send.isPending}
                onClick={() => send.mutate(lines.map(({ id }) => ({ lineId: id, answer })))}
              >
                {t(isOne ? text : ALL_TEXTS[answer])}
              </Button>
            ),
          )}
        </div>
      ) : (
        <Button
          size="lg"
          disabled={answers.length < lines.length}
          loading={send.isPending}
          onClick={() => send.mutate(answers)}
        >
          {t('staff.send', { count: answers.length, all: lines.length })}
        </Button>
      )}
      {isOne && only?.medicine && only.packs > 1 && !hasRecalled ? (
        <button
          type="button"
          className="text-button"
          disabled={send.isPending}
          onClick={() => choose(only)}
        >
          {t(SOME.text)}
        </button>
      ) : null}
      <ErrorNotice error={send.error} />
      {choosing ? (
        <Chooser
          key={choosing.id}
          line={choosing}
          {...(choosing.medicine && { marked: marked[choosing.id] })}
          opened={isChoosing}
          onClose={() => setIsChoosing(false)}
          onChoose={(choice) => {
            // Kept if it does not arrive, so that nobody has to search again.
            const keep = (): void => setMarked({ ...marked, [choosing.id]: choice })
            if (isOne) send.mutate([choice.answer], { onError: keep })
            else keep()
          }}
        />
      ) : null}
    </article>
  )
}

const CHOSEN_TEXTS: Partial<Record<Choice['answer']['answer'], MessageKey>> = {
  'unlisted': 'staff.unlisted',
  'not-askable': 'staff.notAskable',
}

interface LineChoiceProps {
  readonly line: Line
  readonly choice: Choice | undefined
  readonly isBusy: boolean
  readonly onChoose: (choice: Choice) => void
  /** Asks for more: which medicine a typed name means, or how many packs there are. */
  readonly onLook: () => void
}

/** One of several medicines: there, there in part or not, and for a typed name also which one. */
function LineChoice({ line, choice, isBusy, onChoose, onLook }: LineChoiceProps): ReactNode {
  const { t } = useTexts()
  const { id: lineId, medicine, packs } = line
  const given = choice?.answer
  const said = given && CHOSEN_TEXTS[given.answer]
  const all = medicine && packs > 1 ? [CHOICES[0], SOME, CHOICES[1]] : CHOICES
  const choices = all.filter(({ answer }) => !isRecalled(medicine) || answer === 'unavailable')
  return (
    <>
      <div className="kinds item__answer" role="group" aria-label={nameOf(line, t)}>
        {choices.map(({ answer, text }) => {
          const isLook = !medicine && answer === 'available'
          return (
            <button
              key={answer}
              type="button"
              className="kind"
              aria-pressed={
                isLook
                  ? given !== undefined && given.answer !== 'unavailable'
                  : given?.answer === answer
              }
              disabled={isBusy}
              onClick={() =>
                isLook || answer === 'partial' ? onLook() : onChoose({ answer: { lineId, answer } })
              }
            >
              {t(isLook ? 'staff.choose' : text)}
            </button>
          )
        })}
      </div>
      {given?.answer === 'alternative' && choice?.medicine ? (
        <p className="chosen" role="status">
          <bdi>{nameOf({ medicine: choice.medicine }, t)}</bdi> ·{' '}
          {t('packs.count', { packs: given.packs })}
        </p>
      ) : null}
      {given?.answer === 'partial' ? (
        <p className="chosen" role="status">
          {t('packs.of', { packs: given.packs, all: packs })}
        </p>
      ) : null}
      {said ? (
        <p className="chosen" role="status">
          {t(said)}
        </p>
      ) : null}
    </>
  )
}
