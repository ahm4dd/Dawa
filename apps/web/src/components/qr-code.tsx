import QRCode from 'qrcode'

import type { ReactNode } from 'react'

interface QrCodeProps {
  readonly text: string
  readonly label: string
  /** In pixels. Each square of the code should fill whole pixels. */
  readonly width?: number
}

export function QrCode({ text, label, width = 132 }: QrCodeProps): ReactNode {
  const { size, data } = QRCode.create(text).modules
  const path = Array.from(data, (dark, index) =>
    dark ? `M${index % size} ${Math.floor(index / size)}h1v1h-1z` : '',
  ).join('')
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`-2 -2 ${size + 4} ${size + 4}`}
      width={width}
      height={width}
      shapeRendering="crispEdges"
    >
      <rect x={-2} y={-2} width={size + 4} height={size + 4} fill="#fff" />
      <path d={path} />
    </svg>
  )
}
