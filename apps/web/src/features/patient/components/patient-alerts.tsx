import { useEffect, useEffectEvent } from 'react'

import { AlertStack, frontOf, useAlerts } from '@/components/alerts'
import { shownOf } from '@/components/line-name'
import { RunningRequest } from '@/features/patient/components/running-request'
import { useOwnActivity } from '@/features/patient/hooks/use-patient'
import { HAPPENING_TEXTS, happeningsOf, packsIn, topicOf } from '@/features/patient/lib/happenings'
import { doNotGoKey, pageOf } from '@/features/patient/lib/notices'
import { DO_NOT_GO_TEXTS, doNotGoTo, isBroken, isFree } from '@/features/patient/lib/request-state'
import { useNews } from '@/hooks/use-news'
import { useTexts } from '@/lib/i18n'

import type { Alert } from '@/components/alerts'
import type { Happening } from '@/features/patient/lib/happenings'
import type { Activity } from '@/features/patient/lib/request-state'
import type { Texts } from '@/lib/i18n'
import type { Tune } from '@/lib/sound'
import type { ReactNode } from 'react'

/** What the pharmacies did. The patient knows what the patient did (FR-NOT-020). */
const TUNES: Partial<Record<Happening['kind'], Tune>> = {
  'offer': 'good',
  'changed': 'news',
  'withdrawn': 'problem',
  'ready': 'reserved',
  'collected': 'good',
  'declined': 'problem',
  'called-off': 'problem',
  'refused': 'problem',
  'stopped': 'problem',
  'none': 'problem',
  'ended': 'problem',
}

const medicinesOf = (activity: Activity, happening: Happening, t: Texts['t']): Alert['medicines'] =>
  activity.request.lines
    .filter(({ id }) => happening.lineIds.includes(id))
    .map((line) => ({ ...shownOf(line, t), packs: packsIn(happening, activity, line) }))

export function PatientAlerts(): ReactNode {
  const { t } = useTexts()
  const { tell, ...stack } = useAlerts()
  const activity = useOwnActivity().data
  const happenings = activity?.flatMap((each) =>
    happeningsOf(each).map((happening) => ({ ...happening, activity: each })),
  )
  useNews(happenings, (fresh) => {
    const newest = new Map<string, Alert>()
    for (const { activity: about, ...happening } of fresh) {
      const { kind, pharmacy = 0, lineIds } = happening
      const { request } = about
      const medicines = medicinesOf(about, happening, t)
      const tune = TUNES[kind]
      const isOffer = kind === 'offer' || kind === 'changed' || kind === 'withdrawn'
      // Other offers do not matter for what is reserved already (FR-REQ-044).
      if (!tune || (isOffer && !lineIds.some((id) => isFree(about, id)))) continue
      const to = pageOf(about)
      const name = t('pharmacy.name', { number: pharmacy })
      if (isBroken(kind)) {
        // Nobody may go there, so no later news takes its place, and it does not leave by itself.
        const key = doNotGoKey(request.id, pharmacy)
        const title = t(DO_NOT_GO_TEXTS[kind], { pharmacy: name })
        newest.set(key, {
          key,
          tune,
          title,
          medicines,
          to,
          plainOn: [to],
          stays: true,
        })
        continue
      }
      const key = topicOf(happening, about)
      newest.set(key, {
        key,
        tune,
        title: t(HAPPENING_TEXTS[kind], { pharmacy: name }),
        medicines,
        to,
        plainOn: ['/patient/activity', to],
      })
    }
    tell([...newest.values()])
  })
  // It stays until it is not true any more: the pharmacy is back, or something else is reserved.
  const leaveUntrue = useEffectEvent((current: typeof activity) => {
    const isTrue = new Set(
      current?.flatMap((each) =>
        doNotGoTo(each).map(({ number }) => doNotGoKey(each.request.id, number)),
      ),
    )
    stack.leave(({ key, stays }) => stays === true && !isTrue.has(key))
  })
  useEffect(() => leaveUntrue(activity), [activity])
  return (
    <>
      <RunningRequest notice={frontOf(stack.shown)} />
      <AlertStack {...stack} />
    </>
  )
}
