import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { RecallWarning } from '@/components/recall-warning'
import { useCollectedRecalls } from '@/features/patient/hooks/use-patient'
import { dayAndMonth } from '@/lib/format'
import { useTexts } from '@/lib/i18n'
import { nameOfPharmacy } from '@/lib/pharmacy-name'

import type { ReactNode } from 'react'

/** What the patient has at home and nobody should use any more (FR-ADM-044). */
export function CollectedRecalls(): ReactNode {
  const { t } = useTexts()
  const { data = [], error } = useCollectedRecalls()
  // Nobody may think that there is nothing to read.
  if (error) return <ErrorNotice error={error} />
  return data.map(({ requestId, medicine, pharmacy, collectedAt }, index) => (
    // Two names can mean the same medicine, so the place is the key.
    // oxlint-disable-next-line react/no-array-index-key
    <article key={index} className="card">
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
          pharmacy: nameOfPharmacy(pharmacy),
        })}
      </Link>
    </article>
  ))
}
