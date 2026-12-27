import { Link, Outlet, useLocation, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'

import { Frame } from '@/components/frame'
import { Lens } from '@/components/lens'
import { shownOf } from '@/components/line-name'
import { ShortNames } from '@/components/medicine-list'
import { MedicinePicture } from '@/components/medicine-picture'
import { Stays } from '@/components/stays'
import { TabBar } from '@/components/tab-bar'
import { AskDock } from '@/features/patient/components/ask-dock'
import { PatientAlerts } from '@/features/patient/components/patient-alerts'
import { useOwnActivity } from '@/features/patient/hooks/use-patient'
import { ChosenMedicine } from '@/features/patient/lib/chosen'
import { FindingContext, NOTHING_TYPED } from '@/features/patient/lib/finding'
import {
  isRunning,
  progressOf,
  statusOf,
  stepOf,
  doNotGoTo,
} from '@/features/patient/lib/request-state'
import { WantedContext } from '@/features/patient/lib/wanted'
import { useLive } from '@/hooks/use-live'
import { useNow } from '@/hooks/use-now'
import { useTexts } from '@/lib/i18n'
import { usePerson } from '@/lib/session'

import { laterPages } from './later-pages'

import type { Finding } from '@/features/patient/lib/finding'
import type { Wanted } from '@/features/patient/lib/wanted'
import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

export function PatientApp(): ReactNode {
  const { t } = useTexts()
  const { connected, round } = useLive(`patient:${usePerson().id}`)
  const navigate = useNavigate()
  const [medicine, setMedicine] = useState<Medicine | null>(null)
  const [list, setList] = useState<readonly Wanted[]>([])
  const [finding, setFinding] = useState<Finding>(NOTHING_TYPED)
  const change = useCallback((next: Partial<Finding>) => {
    setFinding((now) => ({ ...now, ...next }))
  }, [])
  useEffect(() => void laterPages(), [])
  return (
    <WantedContext value={{ list, setList }}>
      <Frame connected={connected}>
        <ChosenMedicine value={{ medicine, choose: setMedicine }}>
          <FindingContext value={{ ...finding, change }}>
            <Outlet key={round} />
          </FindingContext>
        </ChosenMedicine>
        <Stays>{useRunning()}</Stays>
        {/* Before the tabs, because their names lie on its glass while one becomes the other. */}
        <AskDock
          medicine={medicine}
          onClose={() => {
            // Whoever uses a keyboard stays at the same medicine.
            document.querySelector<HTMLElement>('.medicine[data-checked]')?.focus()
            setMedicine(null)
          }}
          onAsked={(requestId) => {
            setMedicine(null)
            // The next question is about another medicine.
            change({ text: '', form: 'all' })
            void navigate({ to: '/patient/activity/$requestId', params: { requestId } })
          }}
          onListed={(isFirst) => {
            setMedicine(null)
            change({ text: '', form: 'all' })
            // One medicine alone needs no list, so the next one is chosen first.
            void navigate({ to: isFirst ? '/patient/find' : '/patient/list' })
          }}
        />
        <PatientAlerts />
        <TabBar
          label={t('patient.title')}
          tabs={[
            { to: '/patient/find', label: t('patient.find'), icon: 'find' },
            { to: '/patient/activity', label: t('patient.activity'), icon: 'activity' },
            { to: '/patient/settings', label: t('settings.title'), icon: 'settings' },
          ]}
        />
      </Frame>
    </WantedContext>
  )
}

/** On every other page, a small bar says how the newest request is doing, or where not to go. */
function useRunning(): ReactNode {
  const { t } = useTexts()
  const { pathname } = useLocation()
  const now = useNow()
  const all = useOwnActivity().data ?? []
  const [newest] = all
  // Whoever has reserved something else needs that code now. The list still says where not to go.
  const isHeld = newest?.reservations.some(({ state }) => state !== 'collected')
  const stopped = isHeld ? undefined : all.find((each) => doNotGoTo(each).length > 0)
  const shown = stopped ?? newest
  if (!shown || pathname.startsWith('/patient/activity')) return null
  if (!stopped && !isRunning(stepOf(shown))) return null
  const { text, step } = (stopped ? statusOf : progressOf)(shown, now, t)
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
