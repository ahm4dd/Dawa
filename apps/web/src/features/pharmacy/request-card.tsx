import { Button } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { Quantity } from '@/components/quantity'
import { TimeLeft } from '@/components/time-left'
import { When } from '@/components/when'
import { useTexts } from '@/lib/i18n'

import { useAnswer } from './use-pharmacy'

import type { PharmacyRequest } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface RequestCardProps {
  readonly pharmacyId: string
  readonly request: PharmacyRequest
}

/** A question that waits for this pharmacy. One tap answers it. */
export function RequestCard({ pharmacyId, request }: RequestCardProps): ReactNode {
  const { t } = useTexts()
  const answer = useAnswer(pharmacyId, request.id)
  return (
    <article className="card">
      <MedicineName medicine={request.medicine} size={72} />
      <div className="card__facts">
        <Quantity packs={request.packs} size={44} />
        <span className="card__times">
          <span className="soft">
            <When at={request.askedAt} />
          </span>
          <TimeLeft until={request.answerUntil} />
        </span>
      </div>
      <div className="pair">
        <Button size="lg" disabled={answer.isPending} onClick={() => answer.mutate('available')}>
          {t('staff.available')}
        </Button>
        <Button
          size="lg"
          variant="default"
          disabled={answer.isPending}
          onClick={() => answer.mutate('unavailable')}
        >
          {t('staff.unavailable')}
        </Button>
      </div>
      <ErrorNotice error={answer.error} />
    </article>
  )
}
