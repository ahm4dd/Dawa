import { Menu, useDirection } from '@mantine/core'

import { Lens } from './lens'

import type { ReactElement, ReactNode } from 'react'

interface GlassMenuProps {
  /** The button that opens the menu. */
  readonly target: ReactElement
  readonly children: ReactNode
}

/** A glass panel that grows out of its button. It replaces the select box of the browser. */
export function GlassMenu({ target, children }: GlassMenuProps): ReactNode {
  const { dir } = useDirection()
  return (
    <Menu
      position="bottom-end"
      offset={8}
      classNames={{ dropdown: 'glass menu', item: 'menu__item' }}
      transitionProps={{
        duration: 320,
        exitDuration: 160,
        timingFunction: 'var(--soft)',
        transition: {
          in: { transform: 'scale(1)' },
          out: { transform: 'scale(0.2)' },
          common: { transformOrigin: dir === 'rtl' ? 'top left' : 'top right' },
          transitionProperty: 'transform',
        },
      }}
    >
      <Menu.Target>{target}</Menu.Target>
      <Menu.Dropdown>
        <Lens />
        {children}
      </Menu.Dropdown>
    </Menu>
  )
}
