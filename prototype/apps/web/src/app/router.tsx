import { Loader } from '@mantine/core'
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Navigate,
  Outlet,
  useParams,
} from '@tanstack/react-router'
import { lazy, useLayoutEffect } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Frame } from '@/components/frame'
import { Page } from '@/components/page'
import { useTexts } from '@/lib/i18n'
import { useCalm } from '@/lib/use-calm'
import { usePharmacies } from '@/lib/use-pharmacies'

import { StartPage } from './start-page'

import type { ReactNode } from 'react'

/** Each role is loaded when it is opened, so that a phone gets only what it needs (NFR-PERF-05). */
const demoPart = async () => import('@/features/demo')
const patientPart = async () => import('@/features/patient')
const patientLater = async () => (await patientPart()).laterPages()
const pharmacyPart = async () => import('@/features/pharmacy')
const PharmacyApp = lazy(async () => ({ default: (await pharmacyPart()).PharmacyApp }))

const root = createRootRoute({
  component: Root,
  notFoundComponent: () => <Navigate to="/" />,
})

function Root(): ReactNode {
  const [calm] = useCalm()
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-calm', calm)
  }, [calm])
  return <Outlet />
}

const start = createRoute({ getParentRoute: () => root, path: '/', component: StartPage })
const demo = createRoute({
  getParentRoute: () => root,
  path: '/demo',
  component: lazyRouteComponent(demoPart, 'DemoPage'),
})

const patient = createRoute({
  getParentRoute: () => root,
  path: '/patient',
  component: lazyRouteComponent(patientPart, 'PatientApp'),
})
const patientPages = [
  createRoute({
    getParentRoute: () => patient,
    path: '/',
    component: () => <Navigate to="/patient/find" replace />,
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/find',
    component: lazyRouteComponent(patientPart, 'FindPage'),
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/activity',
    component: lazyRouteComponent(patientPart, 'ActivityPage'),
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/activity/$requestId',
    component: lazyRouteComponent(patientLater, 'RequestPage'),
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/settings',
    component: lazyRouteComponent(patientLater, 'PatientSettingsPage'),
  }),
] as const

const pharmacy = createRoute({
  getParentRoute: () => root,
  path: '/pharmacy/$number',
  component: PharmacyByNumber,
})
const pharmacyPages = [
  createRoute({ getParentRoute: () => pharmacy, path: '/', component: ToRequests }),
  createRoute({
    getParentRoute: () => pharmacy,
    path: '/requests',
    component: lazyRouteComponent(pharmacyPart, 'RequestsPage'),
  }),
  createRoute({
    getParentRoute: () => pharmacy,
    path: '/reserved',
    component: lazyRouteComponent(pharmacyPart, 'ReservedPage'),
  }),
  createRoute({
    getParentRoute: () => pharmacy,
    path: '/settings',
    component: lazyRouteComponent(pharmacyPart, 'PharmacySettingsPage'),
  }),
] as const

/** Addresses hold the short number, because people may have to type them. */
function PharmacyByNumber(): ReactNode {
  const { t } = useTexts()
  const { number } = useParams({ from: '/pharmacy/$number' })
  const { data, error } = usePharmacies()
  if (!data) {
    return (
      <Frame>
        <Page title={t('pharmacy.name', { number })}>
          {error ? <ErrorNotice error={error} /> : <Loader aria-label={t('app.loading')} />}
        </Page>
      </Frame>
    )
  }
  const found = data.find((each) => String(each.number) === number)
  return found ? <PharmacyApp key={found.id} pharmacy={found} /> : <Navigate to="/" />
}

function ToRequests(): ReactNode {
  const { number } = useParams({ from: '/pharmacy/$number' })
  return <Navigate to="/pharmacy/$number/requests" params={{ number }} replace />
}

export const router = createRouter({
  routeTree: root.addChildren([
    start,
    demo,
    patient.addChildren(patientPages),
    pharmacy.addChildren(pharmacyPages),
  ]),
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
