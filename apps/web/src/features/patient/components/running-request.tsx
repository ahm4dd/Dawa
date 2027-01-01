import { Link, useLocation } from '@tanstack/react-router'

import { Lens } from '@/components/lens'
import { shownOf } from '@/components/line-name'
import { ShortNames } from '@/components/medicine-list'
import { MedicinePicture } from '@/components/medicine-picture'
import { Stays } from '@/components/stays'
import { useOwnActivity } from '@/features/patient/hooks/use-patient'
import { saysSame } from '@/features/patient/lib/notices'
import {
  doNotGoTo,
  isRunning,
  progressOf,
  statusOf,
  stepOf,
} from '@/features/patient/lib/request-state'
import { useNow } from '@/hooks/use-now'
import { useTexts } from '@/lib/i18n'

import type { Alert } from '@/components/alerts'
import type { ReactNode } from 'react'

interface RunningRequestProps {
  /** The notice that can be read now. The bar does not repeat it. */
  readonly notice: Alert | undefined
}

/** These pages say it themselves. */
const SAYS_IT = /^\/patient(\/activity(?!\/pharmacies\/).*|\/)?$/u

/** On every other page, a small bar says how the newest request is doing, or where not to go. */
export function RunningRequest({ notice }: RunningRequestProps): ReactNode {
  return <Stays>{useRunning(notice)}</Stays>
}

function useRunning(notice: Alert | undefined): ReactNode {
  const { t } = useTexts()
  const { pathname } = useLocation()
  const now = useNow()
  const all = useOwnActivity().data ?? []
  const [newest] = all
  // Whoever has reserved something else needs that code now. The list still says where not to go.
  const isHeld = newest?.reservations.some(({ state }) => state !== 'collected')
  const stopped = isHeld ? undefined : all.find((each) => doNotGoTo(each).length > 0)
  const shown = stopped ?? newest
  if (!shown || SAYS_IT.test(pathname)) return null
  if (!stopped && !isRunning(stepOf(shown))) return null
  const status = (stopped ? statusOf : progressOf)(shown, now, t)
  if (saysSame(notice, shown, status)) return null
  const { text, step } = status
  const { id, lines } = shown.request
  const medicines = lines.map((line) => shownOf(line, t))
  const [first] = medicines
  return (
    <Link
      to="/patient/activity/$requestId"
      params={{ requestId: id }}
      className="glass running"
      data-ready={step === 'confirmed'}
      data-stopped={stopped !== undefined}
    >
      <Lens />
      {first ? <MedicinePicture medicine={first} size={38} /> : null}
      <span className="running__text">
        <strong>
          <ShortNames medicines={medicines} />
        </strong>
        <span role="status">{text}</span>
      </span>
    </Link>
  )
}
