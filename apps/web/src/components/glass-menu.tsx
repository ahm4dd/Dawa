import { Menu } from '@mantine/core'

import { shieldFrom } from '@/lib/second-tap'

import { Lens } from './lens'

import type { ReactElement, ReactNode } from 'react'

interface FreeSpace {
  readonly availableHeight: number
  readonly elements: { readonly floating: HTMLElement }
}

interface GlassMenuProps {
  /** The button that opens the menu. */
  readonly target: ReactElement
  readonly children: ReactNode
}

const fitToScreen = ({ availableHeight, elements }: FreeSpace): void =>
  elements.floating.style.setProperty('--free', `${Math.floor(availableHeight)}px`)

/**
 * A glass panel that grows out of its button and shrinks back into it until nothing is left.
 * It replaces the select box of the browser.
 */
export function GlassMenu({ target, children }: GlassMenuProps): ReactNode {
  return (
    <Menu
      position="bottom-end"
      offset={8}
      // A long menu fits the free space and scrolls inside.
      middlewares={{ size: { padding: 12, apply: fitToScreen } }}
      // The keyboard and a screen reader also scroll the page to a choice. The button can leave the
      // screen then, but the menu must stay.
      hideDetached={false}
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
      <Menu.Dropdown
        onClick={(event) => {
          // A tap beside the choices leaves the menu open.
          if (event.target instanceof Element && event.target.closest('[role^="menuitem"]')) {
            shieldFrom(event)
          }
        }}
      >
        <Lens />
        <div className="menu__choices">{children}</div>
      </Menu.Dropdown>
    </Menu>
  )
}
