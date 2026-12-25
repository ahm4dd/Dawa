import '@fontsource-variable/noto-sans-arabic'
import '@mantine/core/styles.css'
import { Button, createTheme, DirectionProvider, MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { router } from '@/app/router'
import { startI18n } from '@/lib/i18n'

const theme = createTheme({
  primaryColor: 'cyan',
  primaryShade: 9,
  defaultRadius: 'md',
  // Our own font first, so that every phone shows the same letters and widths.
  fontFamily: "'Noto Sans Arabic Variable', system-ui, sans-serif",
  components: {
    // Long words wrap instead of being cut off.
    Button: Button.extend({
      styles: {
        root: { height: 'auto', minHeight: 'var(--button-height)', paddingBlock: 4 },
        label: { whiteSpace: 'normal', textAlign: 'center' },
      },
    }),
  },
})
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } })

await startI18n()

const container = document.querySelector('#root')
if (!container) throw new Error('index.html has no #root')
createRoot(container).render(
  <StrictMode>
    <DirectionProvider>
      <MantineProvider theme={theme} forceColorScheme="light">
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </MantineProvider>
    </DirectionProvider>
  </StrictMode>,
)
