import { ChoiceMenu } from '@/components/choice-menu'
import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { When } from '@/components/when'
import { useTexts } from '@/lib/i18n'

import { useTakesPart } from './participation'
import { useChangeAnswer } from './use-pharmacy'

import type { PharmacyRequest } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface AnsweredRowProps {
  readonly pharmacyId: string
  readonly request: PharmacyRequest
}

/** An answer that was given. The menu shows it and can correct it (FR-RSP-011). */
export function AnsweredRow({ pharmacyId, request }: AnsweredRowProps): ReactNode {
  const { t } = useTexts()
  const { id, medicine, packs, askedAt, answer } = request
  const change = useChangeAnswer(pharmacyId, id)
  const takesPart = useTakesPart(pharmacyId)
  return (
    <article className="row answered enter">
      <MedicineName medicine={medicine}>
        <span className="soft">
          {t('packs.count', { packs })} · <When at={askedAt} />
        </span>
        <span className="verdict" data-good={answer === 'available'}>
          <ChoiceMenu
            label={`${t('staff.changeAnswer')}, ${medicine.name}`}
            value={answer ?? 'unavailable'}
            disabled={change.isPending || !takesPart}
            choices={[
              { value: 'available', label: t('staff.available') },
              { value: 'unavailable', label: t('staff.unavailable') },
            ]}
            onChoose={(next) => change.mutate(next)}
          />
        </span>
      </MedicineName>
      <ErrorNotice error={change.error} refused="error.answer" />
    </article>
  )
}
