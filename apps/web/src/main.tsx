import '@fontsource-variable/leraw'
import '@mantine/core/styles.css'
import '@/theme/tokens.css'
import '@/theme/motion.css'
import '@/theme/glass.css'
import '@/theme/layout.css'
import '@/theme/parts.css'
import { DirectionProvider, localStorageColorSchemeManager, MantineProvider } from '@mantine/core'
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CatchBoundary, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { CrashedApp } from '@/app/crashed-page'
import { router } from '@/app/router'
import { ApiError } from '@/lib/api'
import { startI18n } from '@/lib/i18n'
import { followInstall } from '@/lib/install'
import { followOtherTabs, SESSION_KEY } from '@/lib/session'
import { theme } from '@/theme/theme'

/** The server no longer knows this person, or gives them another role: ask who is here. */
const askWhoIsHere = (error: Error): void => {
  if (!(error instanceof ApiError) || !['signed-out', 'forbidden'].includes(error.code)) return
  void queryClient.invalidateQueries({ queryKey: SESSION_KEY })
}
const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: askWhoIsHere }),
  mutationCache: new MutationCache({ onError: askWhoIsHere }),
  defaultOptions: {
    queries: {
      retry: (count, error) => count < 1 && !(error instanceof ApiError && error.isFinal),
    },
  },
})
const appearance = localStorageColorSchemeManager({ key: 'dawa.appearance' })

// After an update, an open page asks for files that no longer exist. The new page has the new ones.
addEventListener('vite:preloadError', (event) => {
  if (!navigator.onLine) {
    // Loading anew would lose the whole app. The page says that there is no connection.
    event.preventDefault()
    return
  }
  const last = Number(sessionStorage.getItem('dawa.reloaded'))
  // Longer than a slow phone needs to fail again. Then the person decides.
  if (Date.now() - last < 60_000) return
  sessionStorage.setItem('dawa.reloaded', String(Date.now()))
  location.reload()
})

followInstall()
await startI18n()
followOtherTabs()

const container = document.querySelector('#root')
if (!container) throw new Error('index.html has no #root')
createRoot(container).render(
  <StrictMode>
    <DirectionProvider>
      <MantineProvider theme={theme} defaultColorScheme="auto" colorSchemeManager={appearance}>
        <QueryClientProvider client={queryClient}>
          <CatchBoundary getResetKey={() => 'app'} errorComponent={CrashedApp}>
            <RouterProvider router={router} />
          </CatchBoundary>
        </QueryClientProvider>
      </MantineProvider>
    </DirectionProvider>
  </StrictMode>,
)
