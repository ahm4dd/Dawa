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
import { lazy, use, useLayoutEffect } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Frame } from '@/components/frame'
import { Page } from '@/components/page'
import { useCalm } from '@/hooks/use-calm'
import { isDemo } from '@/lib/demo-actor'
import { useTexts } from '@/lib/i18n'
import { CurrentPerson, homeOf, usePerson, useSession } from '@/lib/session'

import { CrashedApp, CrashedPage } from './crashed-page'
import { StartPage } from './start-page'

import type { AccountKind } from '@dawa/contracts'
import type { ReactNode } from 'react'

/**
 * Without a connection, `main.tsx` lets a missing file pass as nothing. Said as an error here, the
 * router asks for it again when the page is opened the next time.
 */
const whole =
  <Part,>(load: () => Promise<Part>) =>
  async (): Promise<Part> => {
    const part = await load()
    if (!part) throw new Error('A part of the app could not be loaded')
    return part
  }

/** Each role is loaded when it is opened, so that a phone gets only what it needs (NFR-PERF-05). */
const accountPart = whole(async () => import('@/features/account'))
const adminPart = whole(async () => import('@/features/admin'))
const demoPart = whole(async () => import('@/features/demo'))
const patientPart = whole(async () => import('@/features/patient'))
const patientLater = whole(async () => (await patientPart()).laterPages())
const pharmacyPart = whole(async () => import('@/features/pharmacy'))
const PatientApp = lazy(async () => ({ default: (await patientPart()).PatientApp }))
const AdminApp = lazy(async () => ({ default: (await adminPart()).AdminApp }))
const SignInPage = lazy(async () => ({ default: (await accountPart()).SignInPage }))
const DemoPage = lazy(async () => ({ default: (await demoPart()).DemoPage }))
const PharmacyApp = lazy(async () => ({ default: (await pharmacyPart()).PharmacyApp }))

const root = createRootRoute({
  component: Root,
  errorComponent: CrashedApp,
  notFoundComponent: () => <Navigate to="/" />,
})

function Root(): ReactNode {
  const [calm] = useCalm()
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-calm', calm)
  }, [calm])
  const { t } = useTexts()
  const { data, error } = useSession()
  // Nothing is shown, and nothing asked, before the server has said who is here.
  if (!data) {
    return (
      <Frame>
        <Page title={t('app.name')}>
          {error ? <ErrorNotice error={error} /> : <Loader aria-label={t('app.loading')} />}
        </Page>
      </Frame>
    )
  }
  return (
    <CurrentPerson value={data.person}>
      <Outlet />
    </CurrentPerson>
  )
}

function FirstPage(): ReactNode {
  const person = use(CurrentPerson)
  if (isDemo()) return <StartPage />
  return person ? <Navigate to={homeOf(person)} replace /> : <SignInPage />
}

/** Only for one kind of person. Everybody else starts at the beginning. */
function Only({ kind, children }: { readonly kind: AccountKind; readonly children: ReactNode }) {
  return use(CurrentPerson)?.kind === kind ? children : <Navigate to="/" replace />
}

const start = createRoute({
  getParentRoute: () => root,
  path: '/',
  component: FirstPage,
  errorComponent: CrashedApp,
})
const join = createRoute({
  getParentRoute: () => root,
  path: '/join',
  errorComponent: CrashedApp,
  component: lazyRouteComponent(accountPart, 'JoinPage'),
})
const demo = createRoute({
  getParentRoute: () => root,
  path: '/demo',
  errorComponent: CrashedApp,
  component: () => (isDemo() ? <DemoPage /> : <Navigate to="/" replace />),
})

const sources = createRoute({
  getParentRoute: () => root,
  path: '/sources',
  errorComponent: CrashedApp,
  component: lazyRouteComponent(
    whole(async () => import('./sources-page')),
    'SourcesPage',
  ),
})

const patient = createRoute({
  getParentRoute: () => root,
  path: '/patient',
  errorComponent: CrashedApp,
  component: () => (
    <Only kind="patient">
      <PatientApp />
    </Only>
  ),
})
const patientPages = [
  createRoute({
    getParentRoute: () => patient,
    path: '/',
    component: lazyRouteComponent(patientPart, 'HomePage'),
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/find',
    component: lazyRouteComponent(patientPart, 'FindPage'),
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/find/typed',
    component: lazyRouteComponent(patientLater, 'TypedPage'),
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/find/$medicineId',
    component: lazyRouteComponent(patientLater, 'MedicinePage'),
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/list',
    component: lazyRouteComponent(patientLater, 'ListPage'),
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/activity',
    component: lazyRouteComponent(patientPart, 'ActivityPage'),
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/activity/earlier',
    component: lazyRouteComponent(patientLater, 'EarlierPage'),
  }),
  createRoute({
    getParentRoute: () => patient,
    path: '/activity/pharmacies/$pharmacyId',
    component: lazyRouteComponent(patientLater, 'PharmacyPage'),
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
  errorComponent: CrashedApp,
  component: () => (
    <Only kind="staff">
      <PharmacyByNumber />
    </Only>
  ),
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
    path: '/requests/earlier',
    component: lazyRouteComponent(pharmacyPart, 'EarlierRequestsPage'),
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
  createRoute({
    getParentRoute: () => pharmacy,
    path: '/settings/staff',
    component: lazyRouteComponent(pharmacyPart, 'StaffPage'),
  }),
  createRoute({
    getParentRoute: () => pharmacy,
    path: '/settings/details',
    component: lazyRouteComponent(pharmacyPart, 'DetailsPage'),
  }),
  createRoute({
    getParentRoute: () => pharmacy,
    path: '/settings/hours',
    component: lazyRouteComponent(pharmacyPart, 'HoursPage'),
  }),
  createRoute({
    getParentRoute: () => pharmacy,
    path: '/settings/alerts',
    component: lazyRouteComponent(pharmacyPart, 'AlertDevicesPage'),
  }),
  createRoute({
    getParentRoute: () => pharmacy,
    path: '/settings/numbers',
    component: lazyRouteComponent(pharmacyPart, 'NumbersPage'),
  }),
] as const

/** Addresses hold the short number, because people may have to type them. */
function PharmacyByNumber(): ReactNode {
  const { number } = useParams({ from: '/pharmacy/$number' })
  const found = usePerson().pharmacies.find((each) => String(each.number) === number)
  return found ? <PharmacyApp key={found.id} pharmacy={found} /> : <Navigate to="/" replace />
}

const admin = createRoute({
  getParentRoute: () => root,
  path: '/admin',
  errorComponent: CrashedApp,
  component: () => (
    <Only kind="admin">
      <AdminApp />
    </Only>
  ),
})
const adminPages = [
  createRoute({
    getParentRoute: () => admin,
    path: '/',
    component: () => <Navigate to="/admin/overview" replace />,
  }),
  createRoute({
    getParentRoute: () => admin,
    path: '/overview',
    component: lazyRouteComponent(adminPart, 'OverviewPage'),
  }),
  createRoute({
    getParentRoute: () => admin,
    path: '/people',
    component: lazyRouteComponent(adminPart, 'PeoplePage'),
  }),
  createRoute({
    getParentRoute: () => admin,
    path: '/pharmacies',
    component: lazyRouteComponent(adminPart, 'PharmaciesPage'),
  }),
  createRoute({
    getParentRoute: () => admin,
    path: '/pharmacies/new',
    component: lazyRouteComponent(adminPart, 'NewPharmacyPage'),
  }),
  createRoute({
    getParentRoute: () => admin,
    path: '/pharmacies/$number',
    component: lazyRouteComponent(adminPart, 'PharmacyStaffPage'),
  }),
  createRoute({
    getParentRoute: () => admin,
    path: '/pharmacies/$number/numbers',
    component: lazyRouteComponent(adminPart, 'PharmacyNumbersPage'),
  }),
  createRoute({
    getParentRoute: () => admin,
    path: '/medicines',
    component: lazyRouteComponent(adminPart, 'MedicinesPage'),
  }),
  createRoute({
    getParentRoute: () => admin,
    path: '/settings',
    component: lazyRouteComponent(adminPart, 'AdminSettingsPage'),
  }),
  createRoute({
    getParentRoute: () => admin,
    path: '/settings/limits',
    component: lazyRouteComponent(adminPart, 'LimitsPage'),
  }),
] as const

function ToRequests(): ReactNode {
  const { number } = useParams({ from: '/pharmacy/$number' })
  return <Navigate to="/pharmacy/$number/requests" params={{ number }} replace />
}

export const router = createRouter({
  routeTree: root.addChildren([
    start,
    join,
    demo,
    sources,
    admin.addChildren(adminPages),
    patient.addChildren(patientPages),
    pharmacy.addChildren(pharmacyPages),
  ]),
  scrollRestoration: true,
  // Inside the pages of a role, so the tabs stay usable.
  defaultErrorComponent: CrashedPage,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
