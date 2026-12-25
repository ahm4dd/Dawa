import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router'

import { StartPage } from './start-page'

const root = createRootRoute()
const start = createRoute({ getParentRoute: () => root, path: '/', component: StartPage })

export const router = createRouter({ routeTree: root.addChildren([start]) })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
