import { Link, Outlet, useLocation } from '@tanstack/react-router'

import { Frame } from '@/components/frame'
import { Lens } from '@/components/lens'
import { MedicinePicture } from '@/components/medicine-picture'
import { TabBar } from '@/components/tab-bar'
import { useTexts } from '@/lib/i18n'
import { useLive } from '@/lib/use-live'

import { PatientAlerts } from './patient-alerts'
import { isRunning, statusOf, stepOf } from './request-state'
import { patientTopic, useOwnActivity } from './use-patient'

import type { ReactNode } from 'react'

export function PatientApp(): ReactNode {
  const { t } = useTexts()
  const { connected, round } = useLive(patientTopic)
  return (
    <Frame connected={connected}>
      <Outlet key={round} />
      <Running />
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

/** On every other page, a small bar says how the newest request is doing. */
function Running(): ReactNode {
  const { t } = useTexts()
  const { pathname } = useLocation()
  const [newest] = useOwnActivity().data ?? []
  if (!newest || pathname.startsWith('/patient/activity')) return null
  const step = stepOf(newest.request, newest.reservation)
  if (!isRunning(step)) return null
  const { id, medicine } = newest.request
  return (
    <Link
      to="/patient/activity/$requestId"
      params={{ requestId: id }}
      className="glass running"
      data-ready={step === 'confirmed'}
    >
      <Lens />
      <MedicinePicture medicine={medicine} size={38} />
      <span className="running__text">
        <strong>
          <bdi>{medicine.name}</bdi>
        </strong>
        <span role="status">{statusOf(newest, t)}</span>
      </span>
    </Link>
  )
}
