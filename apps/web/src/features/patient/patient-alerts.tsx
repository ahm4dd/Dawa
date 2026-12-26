import { useEffect, useEffectEvent } from 'react'

import { AlertStack, useAlerts } from '@/components/alerts'
import { useTexts } from '@/lib/i18n'
import { useNews } from '@/lib/use-news'

import { HAPPENING_TEXTS, happeningsOf } from './happenings'
import { stoppedAt } from './request-state'
import { useOwnActivity } from './use-patient'

import type { Happening } from './happenings'
import type { Alert } from '@/components/alerts'
import type { Tune } from '@/lib/sound'
import type { ReactNode } from 'react'

/** What the pharmacies did. The patient knows what the patient did (FR-NOT-020). */
const TUNES: Partial<Record<Happening['kind'], Tune>> = {
  offer: 'good',
  withdrawn: 'problem',
  ready: 'reserved',
  collected: 'good',
  declined: 'problem',
  stopped: 'problem',
  none: 'problem',
  ended: 'problem',
}

const stoppedKey = (requestId: string): string => `${requestId} stopped`

export function PatientAlerts(): ReactNode {
  const { t } = useTexts()
  const { tell, ...stack } = useAlerts()
  const activity = useOwnActivity().data
  const happenings = activity?.flatMap((each) =>
    happeningsOf(each).map((happening) => ({ ...happening, activity: each })),
  )
  useNews(happenings, (fresh) => {
    const newest = new Map<string, Alert>()
    for (const { kind, pharmacy = 0, activity: about } of fresh) {
      const { request, reservation } = about
      const tune = TUNES[kind]
      // Other offers do not matter while one is reserved (FR-REQ-044).
      if (!tune || (reservation && (kind === 'offer' || kind === 'withdrawn'))) continue
      const to = `/patient/activity/${request.id}`
      const name = t('pharmacy.name', { number: pharmacy })
      if (kind === 'stopped') {
        // Nobody may go there, so no later news takes its place, and it does not leave by itself.
        const key = stoppedKey(request.id)
        const title = t('patient.stopped', { pharmacy: name })
        newest.set(key, {
          key,
          tune,
          title,
          medicine: request.medicine,
          to,
          plainOn: [to],
          stays: true,
        })
        continue
      }
      // Later news about a request says more than earlier news.
      newest.set(request.id, {
        key: request.id,
        tune,
        title: t(HAPPENING_TEXTS[kind], { pharmacy: name }),
        medicine: request.medicine,
        to,
        plainOn: ['/patient/activity', to],
      })
    }
    tell([...newest.values()])
  })
  // It stays until it is not true any more: the pharmacy is back, or something else is reserved.
  const leaveUntrue = useEffectEvent((current: typeof activity) => {
    const isTrue = new Set(
      current?.filter((each) => stoppedAt(each)).map(({ request }) => stoppedKey(request.id)),
    )
    stack.leave(({ key, stays }) => stays === true && !isTrue.has(key))
  })
  useEffect(() => leaveUntrue(activity), [activity])
  return <AlertStack {...stack} />
}
