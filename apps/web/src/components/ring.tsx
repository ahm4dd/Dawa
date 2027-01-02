import type { ReactNode } from 'react'

export type RingPart = 'yes' | 'no' | 'waiting'

interface RingProps {
  readonly parts: readonly RingPart[]
  readonly children: ReactNode
}

const RADIUS = 86
const CENTRE = 100

const point = (angle: number): string => {
  const radians = ((angle - 90) * Math.PI) / 180
  return `${CENTRE + RADIUS * Math.cos(radians)} ${CENTRE + RADIUS * Math.sin(radians)}`
}

/** One piece for each pharmacy that was asked. A piece draws itself when that pharmacy answers. */
export function Ring({ parts, children }: RingProps): ReactNode {
  const step = 360 / parts.length
  // Round ends stick out, so the gap is wider than it looks. Many pieces share less space.
  const gap = parts.length === 1 ? 0.01 : Math.min(20, step * 0.55)
  return (
    <div className="ring">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {parts.map((part, index) => {
          const from = index * step + gap / 2
          const to = (index + 1) * step - gap / 2
          const arc = `M${point(from)}A${RADIUS} ${RADIUS} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}`
          return (
            // Pieces have no identity of their own, only a place.
            // oxlint-disable-next-line react/no-array-index-key
            <g key={index}>
              <path d={arc} data-part="waiting" data-busy={part === 'waiting'} />
              {part === 'waiting' ? null : (
                <path key={part} d={arc} data-part={part} pathLength={1} />
              )}
            </g>
          )
        })}
      </svg>
      <div className="ring__inside">{children}</div>
    </div>
  )
}
