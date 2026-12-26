import { Menu, useDirection } from '@mantine/core'

import { Icon } from './icon'
import { Lens } from './lens'

import type { ReactNode } from 'react'

interface Choice<Value extends string> {
  readonly value: Value
  readonly label: string
}

interface ChoiceMenuProps<Value extends string> {
  readonly label: string
  readonly value: Value
  readonly choices: readonly Choice<Value>[]
  readonly onChoose: (value: Value) => void
}

/** A glass menu that grows out of its button. It replaces the select box of the browser. */
export function ChoiceMenu<Value extends string>({
  label,
  value,
  choices,
  onChoose,
}: ChoiceMenuProps<Value>): ReactNode {
  const { dir } = useDirection()
  const chosen = choices.find((choice) => choice.value === value)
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
      <Menu.Target>
        <button type="button" className="menu__button" aria-label={`${label}: ${chosen?.label}`}>
          <bdi>{chosen?.label}</bdi>
          <Icon name="down" size={18} />
        </button>
      </Menu.Target>
      <Menu.Dropdown>
        <Lens />
        <Menu.RadioGroup value={value} onChange={(next) => onChoose(next as Value)}>
          {choices.map((choice) => (
            <Menu.RadioItem key={choice.value} value={choice.value} closeMenuOnClick>
              <bdi>{choice.label}</bdi>
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      </Menu.Dropdown>
    </Menu>
  )
}
