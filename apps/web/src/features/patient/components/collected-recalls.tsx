import { Link } from '@tanstack/react-router'

import { MedicineName } from '@/components/medicine-name'
import { RecallWarning } from '@/components/recall-warning'
import { useCollectedRecalls } from '@/features/patient/hooks/use-patient'
import { dayAndMonth } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** What the patient has at home and nobody should use any more (FR-ADM-044). */
export function CollectedRecalls(): ReactNode {
  const { t } = useTexts()
  const { data = [] } = useCollectedRecalls()
  return data.map(({ requestId, medicine, pharmacy, collectedAt }) => (
    <article key={`${requestId} ${medicine.id}`} className="card">
      <MedicineName medicine={medicine} />
      <RecallWarning medicine={medicine} all="recall.collected" />
      <Link
        className="quiet-link"
        to="/patient/activity/$requestId"
        params={{ requestId }}
        state={{ cameFrom: '/patient' }}
      >
        {t('recall.collectedOn', {
          day: dayAndMonth(new Date(collectedAt)),
          pharmacy: t('pharmacy.name', { number: pharmacy.number }),
        })}
      </Link>
    </article>
  ))
}
