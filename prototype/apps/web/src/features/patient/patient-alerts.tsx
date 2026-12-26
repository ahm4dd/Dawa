import { AlertStack, useAlerts } from '@/components/alerts'
import { useTexts } from '@/lib/i18n'
import { useNews } from '@/lib/use-news'

import { HAPPENING_TEXTS, happeningsOf } from './happenings'
import { useOwnActivity } from './use-patient'

import type { Happening } from './happenings'
import type { Tune } from '@/lib/sound'
import type { ReactNode } from 'react'

/** What the pharmacies did. The patient knows what the patient did (FR-NOT-020). */
const TUNES: Partial<Record<Happening['kind'], Tune>> = {
  offer: 'good',
  withdrawn: 'problem',
  ready: 'reserved',
  collected: 'good',
  declined: 'problem',
  none: 'problem',
}

export function PatientAlerts(): ReactNode {
  const { t } = useTexts()
  const { shown, tell, close } = useAlerts()
  const activity = useOwnActivity().data
  const happenings = activity?.flatMap((each) =>
    happeningsOf(each).map((happening) => ({ ...happening, activity: each })),
  )
  useNews(happenings, (fresh) => {
    // Several at once would only cover each other.
    const news = fresh.findLast(
      ({ kind, activity: { reservation } }) =>
        // Other offers do not matter while one is reserved (FR-REQ-044).
        TUNES[kind] !== undefined && !(reservation && (kind === 'offer' || kind === 'withdrawn')),
    )
    const tune = news && TUNES[news.kind]
    if (!tune) return
    const { kind, pharmacy = 0, activity: about } = news
    const { id, medicine } = about.request
    tell({
      kind: id,
      tune,
      title: t(HAPPENING_TEXTS[kind], { pharmacy: t('pharmacy.name', { number: pharmacy }) }),
      medicine,
      to: `/patient/activity/${id}`,
      plainOn: ['/patient/activity', `/patient/activity/${id}`],
    })
  })
  return <AlertStack shown={shown} close={close} />
}
