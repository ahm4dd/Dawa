import '@fontsource-variable/leraw'
import '@mantine/core/styles.css'
import '@/theme/tokens.css'
import '@/theme/motion.css'
import '@/theme/glass.css'
import '@/theme/layout.css'
import '@/theme/parts.css'
import { DirectionProvider, localStorageColorSchemeManager, MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { router } from '@/app/router'
import { startI18n } from '@/lib/i18n'
import { theme } from '@/theme/theme'

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } })
const appearance = localStorageColorSchemeManager({ key: 'dawa.appearance' })

await startI18n()

const container = document.querySelector('#root')
if (!container) throw new Error('index.html has no #root')
createRoot(container).render(
  <StrictMode>
    <DirectionProvider>
      <MantineProvider theme={theme} defaultColorScheme="auto" colorSchemeManager={appearance}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </MantineProvider>
    </DirectionProvider>
  </StrictMode>,
)
