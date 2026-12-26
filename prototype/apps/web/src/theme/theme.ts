import { Button, createTheme } from '@mantine/core'

import type { MantineColorsTuple } from '@mantine/core'

/** Pharmacy green. It always means "yes" or "this is the next step". */
const accent: MantineColorsTuple = [
  '#e6f8ee',
  '#c6f0d8',
  '#8be8b8',
  '#3ddc8e',
  '#1fc97a',
  '#12a663',
  '#0a8f54',
  '#067a48',
  '#056039',
  '#04452a',
]

export const theme = createTheme({
  colors: { accent },
  primaryColor: 'accent',
  primaryShade: { light: 7, dark: 3 },
  autoContrast: true,
  black: '#0d1513',
  defaultRadius: 'xl',
  // Has every Kurdish, Arabic and Latin letter we need, so all phones show the same shapes.
  fontFamily: "'Leraw Variable', system-ui, sans-serif",
  components: {
    // Long words wrap, and there is room for the low and high marks of Kurdish and Arabic letters.
    Button: Button.extend({
      defaultProps: { variant: 'filled' },
      styles: {
        root: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: 'auto',
          minHeight: 'max(44px, var(--button-height))',
          paddingBlock: 4,
        },
        label: { whiteSpace: 'normal', textAlign: 'center', lineHeight: 1.5, overflow: 'visible' },
      },
    }),
  },
})
