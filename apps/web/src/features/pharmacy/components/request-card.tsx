import { Button } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { Quantity } from '@/components/quantity'
import { Reference } from '@/components/reference'
import { TimeLeft } from '@/components/time-left'
import { When } from '@/components/when'
import { useAnswer } from '@/features/pharmacy/hooks/use-pharmacy'
import { useTexts } from '@/lib/i18n'

import type { Answer, PharmacyRequest } from '@dawa/contracts'
import type { ReactNode } from 'react'

const CHOICES = [
  { answer: 'available', text: 'staff.available' },
  { answer: 'unavailable', text: 'staff.unavailable' },
] as const

interface RequestCardProps {
  readonly pharmacyId: string
  readonly request: PharmacyRequest
}

/**
 * A question that waits for this pharmacy. One tap answers it if the same is true for all its
 * medicines. Otherwise each is marked, and then all answers are sent together (FR-RSP-004).
 */
export function RequestCard({ pharmacyId, request }: RequestCardProps): ReactNode {
  const { t } = useTexts()
  const { lines } = request
  const send = useAnswer(pharmacyId, request.id)
  const [marked, setMarked] = useState<Readonly<Record<string, Answer>>>({})
  const answers = lines.flatMap(({ id }) => {
    const answer = marked[id]
    return answer ? [{ lineId: id, answer }] : []
  })
  const isOne = lines.length === 1
  return (
    <article className="card">
      <p className="card__head soft">
        <Reference reference={request.reference} />
        <When at={request.askedAt} />
      </p>
      {lines.map(({ id, medicine, packs }) => (
        <div key={id} className="item">
          <MedicineName medicine={medicine} size={isOne ? 72 : 60} />
          <Quantity packs={packs} size={isOne ? 44 : 34} />
          {isOne ? null : (
            <div
              className="kinds item__answer"
              role="group"
              aria-label={[medicine.name, medicine.strength].filter(Boolean).join(' ')}
            >
              {CHOICES.map(({ answer, text }) => (
                <button
                  key={answer}
                  type="button"
                  className="kind"
                  aria-pressed={marked[id] === answer}
                  disabled={send.isPending}
                  onClick={() => setMarked({ ...marked, [id]: answer })}
                >
                  {t(text)}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      <TimeLeft until={request.answerUntil} />
      {answers.length === 0 ? (
        <div className="pair">
          {CHOICES.map(({ answer, text }) => (
            <Button
              key={answer}
              size="lg"
              variant={answer === 'available' ? 'filled' : 'default'}
              disabled={send.isPending}
              onClick={() => send.mutate(lines.map(({ id }) => ({ lineId: id, answer })))}
            >
              {t(isOne ? text : ALL_TEXTS[answer])}
            </Button>
          ))}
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
      <ErrorNotice error={send.error} />
    </article>
  )
}

const ALL_TEXTS = { available: 'staff.allAvailable', unavailable: 'staff.noneAvailable' } as const
