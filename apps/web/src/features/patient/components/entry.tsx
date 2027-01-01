import { Link } from '@tanstack/react-router'

import { Icon } from '@/components/icon'
import { shownOf } from '@/components/line-name'
import { ShortNames } from '@/components/medicine-list'
import { MedicinePicture } from '@/components/medicine-picture'
import { When } from '@/components/when'
import { happeningsOf } from '@/features/patient/lib/happenings'
import { packsOf, statusOf } from '@/features/patient/lib/request-state'
import { useNow } from '@/hooks/use-now'
import { useTexts } from '@/lib/i18n'

import type { Activity } from '@/features/patient/lib/request-state'
import type { ReactNode } from 'react'

type CameFrom = '/patient' | '/patient/activity/earlier' | `/patient/activity/pharmacies/${string}`

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** Where a request was opened, if not in the activity, so that the way back leads there. */
    cameFrom?: CameFrom
  }
}

interface EntryProps {
  readonly activity: Activity
  readonly cameFrom?: CameFrom
}

/** One request: what it is, where it stands, and when something last happened. */
export function Entry({ activity, cameFrom }: EntryProps): ReactNode {
  const { t } = useTexts()
  const { id, lines, askedAt } = activity.request
  const medicines = lines.map((line) => shownOf(line, t))
  const [first] = lines
  const { text, step, code } = statusOf(activity, useNow(), t)
  const last = happeningsOf(activity).findLast(({ at }) => at)
  return (
    <Link
      className="row entry"
      to="/patient/activity/$requestId"
      params={{ requestId: id }}
      state={{ ...(cameFrom && { cameFrom }) }}
    >
      {first ? <MedicinePicture medicine={shownOf(first, t)} size={52} /> : null}
      <span className="named__text">
        <strong>
          <ShortNames medicines={medicines} />
        </strong>
        <span className="entry__status" data-step={step}>
          {text}
        </span>
        <span className="soft">
          {/* Several medicines have different numbers, and the page of the request shows them. */}
          {first && lines.length === 1
            ? `${t('packs.count', { packs: packsOf(activity, first) })} · `
            : null}
          <When at={last?.at ?? askedAt} />
        </span>
      </span>
      {code ? <bdi className="entry__code">{code}</bdi> : <Icon name="next" size={20} />}
    </Link>
  )
}
