import { useEffect, useId, useRef, useState } from 'react'

import type { ReactNode } from 'react'

/** How far the curved rim reaches into the glass, and how strongly it bends, in pixels. */
const RIM = 20
const BEND = 26
const GLASS = 1.5
/** Waits until a growing panel has stopped before it computes a new lens. */
const SETTLE_MS = 140

/** Only Chrome and its relatives can bend what is behind an element. Others show clear blur. */
const canBend = navigator.userAgent.includes('Chrome/')

/** Snell's law for a rounded glass edge: how far light is moved at each depth, from 0 to 1. */
const profile = ((): number[] => {
  const raw = Array.from({ length: RIM }, (_, depth) => {
    const x = (depth + 0.5) / RIM
    const height = (1 - (1 - x) ** 4) ** 0.25
    const slope = (1 - x) ** 3 / height ** 3
    const angle = Math.atan(slope)
    return height * Math.tan(angle - Math.asin(Math.sin(angle) / GLASS))
  })
  const most = Math.max(...raw)
  return raw.map((value) => value / most)
})()

/** A picture in which red and green say how far each point moves sideways and up or down. */
function bendingMap(width: number, height: number, radius: number): string {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return ''
  const image = context.createImageData(width, height)
  const round = Math.min(radius, width / 2, height / 2)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // The vector from the nearest point of the inner, sharp-cornered shape.
      const dx = x + 0.5 - Math.min(Math.max(x + 0.5, round), width - round)
      const dy = y + 0.5 - Math.min(Math.max(y + 0.5, round), height - round)
      const away = Math.hypot(dx, dy)
      const bend = profile[Math.floor(round - away)] ?? 0
      const at = (y * width + x) * 4
      image.data[at] = 128 - (away > 0 ? (dx / away) * bend * 127 : 0)
      image.data[at + 1] = 128 - (away > 0 ? (dy / away) * bend * 127 : 0)
      image.data[at + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
  return canvas.toDataURL()
}

interface Shape {
  readonly width: number
  readonly height: number
  readonly map: string
}

/** The clear layer of a floating panel. Put it inside an element with the class `glass`. */
export function Lens(): ReactNode {
  const id = `lens-${useId().replaceAll(/\W/gu, '')}`
  const layer = useRef<HTMLDivElement>(null)
  const [shape, setShape] = useState<Shape>()

  useEffect(() => {
    let settle: ReturnType<typeof setTimeout> | undefined
    const observer = new ResizeObserver(([entry]) => {
      clearTimeout(settle)
      settle = setTimeout(() => {
        if (!entry) return
        const width = Math.round(entry.contentRect.width)
        const height = Math.round(entry.contentRect.height)
        if (width < 1 || height < 1) return
        const radius = Number(getComputedStyle(entry.target).borderTopLeftRadius.replace('px', ''))
        setShape({ width, height, map: bendingMap(width, height, radius) })
      }, SETTLE_MS)
    })
    if (canBend && layer.current) observer.observe(layer.current)
    return () => {
      clearTimeout(settle)
      observer.disconnect()
    }
  }, [])

  return (
    <div
      ref={layer}
      className="lens"
      aria-hidden="true"
      style={shape ? { backdropFilter: `blur(7px) url(#${id}) var(--tone)` } : {}}
    >
      {shape ? (
        <svg>
          <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feImage href={shape.map} width={shape.width} height={shape.height} result="map" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale={BEND * 2}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </svg>
      ) : null}
    </div>
  )
}
