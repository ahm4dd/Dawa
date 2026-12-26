import { Menu } from '@mantine/core'

import { Lens } from './lens'

import type { ReactElement, ReactNode } from 'react'

interface GlassMenuProps {
  /** The button that opens the menu. */
  readonly target: ReactElement
  readonly children: ReactNode
}

/**
 * A glass panel that grows out of its button and shrinks back into it until nothing is left.
 * It replaces the select box of the browser.
 */
export function GlassMenu({ target, children }: GlassMenuProps): ReactNode {
  return (
    <Menu
      position="bottom-end"
      offset={8}
      classNames={{ dropdown: 'glass menu', item: 'menu__item' }}
      transitionProps={{
        duration: 380,
        exitDuration: 260,
        transition: {
          in: { transform: 'scale(1)', transitionTimingFunction: 'var(--soft)' },
          out: { transform: 'scale(0)', transitionTimingFunction: 'var(--away)' },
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
