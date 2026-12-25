import {
  createRootRoute,
  createRoute,
  createRouter,
  Navigate,
  useParams,
} from '@tanstack/react-router'

import { DemoPage } from '@/features/demo/demo-page'
import { PatientPage } from '@/features/patient/patient-page'
import { PharmacyPage } from '@/features/pharmacy/pharmacy-page'
import { usePharmacies } from '@/lib/use-pharmacies'

import { StartPage } from './start-page'

import type { ReactNode } from 'react'

const root = createRootRoute({ notFoundComponent: () => <Navigate to="/" /> })
const parent = (): typeof root => root

const start = createRoute({ getParentRoute: parent, path: '/', component: StartPage })
const patient = createRoute({ getParentRoute: parent, path: '/patient', component: PatientPage })
const demo = createRoute({ getParentRoute: parent, path: '/demo', component: DemoPage })
const pharmacy = createRoute({
  getParentRoute: parent,
  path: '/pharmacy/$number',
  component: PharmacyByNumber,
})

/** Addresses hold the short number, because people may have to type them. */
function PharmacyByNumber(): ReactNode {
  const { number } = useParams({ from: '/pharmacy/$number' })
  const { data } = usePharmacies()
  if (!data) return null
  const found = data.find((each) => String(each.number) === number)
  return found ? <PharmacyPage key={found.id} pharmacy={found} /> : <Navigate to="/" />
}

export const router = createRouter({
  routeTree: root.addChildren([start, patient, pharmacy, demo]),
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
