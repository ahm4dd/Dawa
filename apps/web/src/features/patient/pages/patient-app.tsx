import { Outlet, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'

import { Frame } from '@/components/frame'
import { TabBar } from '@/components/tab-bar'
import { AskDock } from '@/features/patient/components/ask-dock'
import { PatientAlerts } from '@/features/patient/components/patient-alerts'
import { ChosenMedicine } from '@/features/patient/lib/chosen'
import { FindingContext, NOTHING_TYPED } from '@/features/patient/lib/finding'
import { WantedContext } from '@/features/patient/lib/wanted'
import { useLive } from '@/hooks/use-live'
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
            { to: '/patient', label: t('home.title'), icon: 'home' },
            { to: '/patient/find', label: t('patient.find'), icon: 'find', also: '/patient/list' },
            { to: '/patient/activity', label: t('patient.activity'), icon: 'activity' },
            { to: '/patient/settings', label: t('settings.title'), icon: 'settings' },
          ]}
        />
      </Frame>
    </WantedContext>
  )
}
