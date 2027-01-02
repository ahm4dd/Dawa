import { Menu } from '@mantine/core'

import { GlassMenu } from './glass-menu'
import { Icon } from './icon'

import type { ReactNode } from 'react'

interface Choice<Value extends string> {
  readonly value: Value
  readonly label: string
}

interface ChoiceMenuProps<Value extends string> {
  readonly label: string
  readonly value: Value
  readonly choices: readonly Choice<Value>[]
  readonly disabled?: boolean
  readonly onChoose: (value: Value) => void
}

/** Shows what is chosen, and offers the other choices. */
export function ChoiceMenu<Value extends string>({
  label,
  value,
  choices,
  disabled = false,
  onChoose,
}: ChoiceMenuProps<Value>): ReactNode {
  const chosen = choices.find((choice) => choice.value === value)
  return (
    <GlassMenu
      target={
        <button
          type="button"
          className="menu__button"
          aria-label={`${label}: ${chosen?.label}`}
          disabled={disabled}
        >
          <bdi>{chosen?.label}</bdi>
          <Icon name="down" size={18} />
        </button>
      }
    >
      <Menu.RadioGroup
        value={value}
        onChange={(next) => {
          if (next !== value) onChoose(next as Value)
        }}
      >
        {choices.map((choice) => (
          <Menu.RadioItem key={choice.value} value={choice.value} closeMenuOnClick>
            <bdi>{choice.label}</bdi>
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
    </GlassMenu>
  )
}
