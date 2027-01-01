import type { ReactNode } from 'react'

const PATHS = {
  home: 'M4 11 12 4l8 7v9h-5.5v-5.5h-5V20H4z',
  find: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 20.5 20.5',
  activity: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2',
  settings:
    'M4 7.5h7M17 7.5h3M4 16.5h3M13 16.5h7M14 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM10 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  requests: 'M4 13.5 6.5 5h11L20 13.5V19H4zM4 13.5h4.5l1.5 2.5h4l1.5-2.5H20',
  prescription: 'M6.5 3.5h7.5l4 4v13H6.5zM14 3.5v4h4M9.5 12h5M9.5 15.5h5',
  reserved: 'M7 4h10v16.5l-5-4-5 4z',
  pharmacy: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
  people:
    'M9 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM2.5 19.5c0-3.3 2.9-5 6.5-5s6.5 1.7 6.5 5M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.9c1.9.7 3 2.3 3 4.6',
  pickup:
    'M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M8 12.2l2.8 2.8L16 9.5',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  down: 'M6.5 9.5 12 15l5.5-5.5',
  next: 'M9.5 6l6 6-6 6',
  back: 'M14.5 6l-6 6 6 6',
  pause: 'M8.5 5v14M15.5 5v14',
  silent: 'M4 9.5h3.5L12 5.5v13L7.5 14.5H4zM16 9.5l5 5M21 9.5l-5 5',
  warning: 'M12 8v5M12 16.5v.01M12 3.5 21.5 20h-19z',
} as const

export type IconName = keyof typeof PATHS

interface IconProps {
  readonly name: IconName
  readonly size?: number
}

export function Icon({ name, size = 24 }: IconProps): ReactNode {
  return (
    <svg
      className={name === 'next' || name === 'back' ? 'icon icon--turns' : 'icon'}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
