import { Link, Outlet, useLocation, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'

import { Frame } from '@/components/frame'
import { Lens } from '@/components/lens'
import { MedicinePicture } from '@/components/medicine-picture'
import { Stays } from '@/components/stays'
import { TabBar } from '@/components/tab-bar'
import { useTexts } from '@/lib/i18n'
import { usePerson } from '@/lib/session'
import { useLive } from '@/lib/use-live'
import { useNow } from '@/lib/use-now'

import { AskDock } from './ask-dock'
import { ChosenMedicine } from './chosen'
import { FindingContext, NOTHING_TYPED } from './finding'
import { laterPages } from './later-pages'
import { PatientAlerts } from './patient-alerts'
import { isRunning, statusOf, stepOf, stoppedAt } from './request-state'
import { useOwnActivity } from './use-patient'

import type { Finding } from './finding'
import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

export function PatientApp(): ReactNode {
  const { t } = useTexts()
  const { connected, round } = useLive(`patient:${usePerson().id}`)
  const navigate = useNavigate()
  const [medicine, setMedicine] = useState<Medicine | null>(null)
  const [finding, setFinding] = useState<Finding>(NOTHING_TYPED)
  const change = useCallback((next: Partial<Finding>) => {
    setFinding((now) => ({ ...now, ...next }))
  }, [])
  useEffect(() => void laterPages(), [])
  return (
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
  const isHeld = newest?.reservation && newest.reservation.state !== 'collected'
  const stopped = isHeld ? undefined : all.find((each) => stoppedAt(each))
  const shown = stopped ?? newest
  if (!shown || pathname.startsWith('/patient/activity')) return null
  const step = stepOf(shown.request, shown.reservation)
  if (!stopped && !isRunning(step)) return null
  const { id, medicine } = shown.request
  return (
    <Link
      to="/patient/activity/$requestId"
      params={{ requestId: id }}
      className="glass running"
      data-ready={step === 'confirmed'}
      data-stopped={stopped !== undefined}
    >
      <Lens />
      <MedicinePicture medicine={medicine} size={38} />
      <span className="running__text">
        <strong>
          <bdi>{medicine.name}</bdi>
        </strong>
        <span role="status">{statusOf(shown, now, t)}</span>
      </span>
    </Link>
  )
}
