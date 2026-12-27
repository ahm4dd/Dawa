import { Drawer } from '@mantine/core'
import { useRef, useState } from 'react'

import { useKeyboardSpace } from '@/hooks/use-keyboard-space'
import { useTexts } from '@/lib/i18n'

import { Icon } from './icon'
import { Lens } from './lens'

import type { PointerEvent, ReactNode } from 'react'

/** Pulled this far down, in pixels, or this fast, in pixels per millisecond, the sheet closes. */
const FAR = 110
const FAST = 0.6

interface SheetProps {
  readonly title: string
  readonly opened: boolean
  readonly onClose: () => void
  readonly children: ReactNode
}

/** A glass panel from the lower edge. It follows the finger and closes when it is pulled down. */
export function Sheet({ title, opened, onClose, children }: SheetProps): ReactNode {
  const { t } = useTexts()
  useKeyboardSpace()
  const start = useRef<{ y: number; at: number }>(null)
  const [pulled, setPulled] = useState<number>()

  const release = ({ clientY, timeStamp }: PointerEvent): void => {
    if (!start.current) return
    const way = clientY - start.current.y
    const speed = way / Math.max(1, timeStamp - start.current.at)
    start.current = null
    setPulled(undefined)
    if (way > FAR || (way > 24 && speed > FAST)) onClose()
  }

  return (
    <Drawer.Root
      opened={opened}
      onClose={onClose}
      position="bottom"
      classNames={{ inner: 'sheet-inner', content: 'sheet-content', overlay: 'sheet-overlay' }}
      transitionProps={{ duration: 480, exitDuration: 220, timingFunction: 'var(--soft)' }}
    >
      <Drawer.Overlay />
      <Drawer.Content>
        <div
          className="glass sheet"
          data-pulled={pulled !== undefined}
          style={{ transform: `translateY(${pulled ?? 0}px)` }}
        >
          <Lens />
          <div
            className="sheet__head"
            onPointerDown={(event) => {
              if ((event.target as Element).closest('button')) return
              event.currentTarget.setPointerCapture(event.pointerId)
              start.current = { y: event.clientY, at: event.timeStamp }
            }}
            onPointerMove={({ clientY }) => {
              if (start.current) setPulled(Math.max(0, clientY - start.current.y))
            }}
            onPointerUp={release}
            onPointerCancel={release}
          >
            <Drawer.Title className="sheet__title">{title}</Drawer.Title>
            <button
              type="button"
              className="round round--plain"
              aria-label={t('app.close')}
              onClick={onClose}
            >
              <Icon name="close" size={20} />
            </button>
          </div>
          <div className="sheet__body">{children}</div>
        </div>
      </Drawer.Content>
    </Drawer.Root>
  )
}
