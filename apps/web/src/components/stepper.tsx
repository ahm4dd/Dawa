import { useTexts } from '@/lib/i18n'

import { Icon } from './icon'

import type { ReactNode } from 'react'

interface StepperProps {
  readonly packs: number
  readonly most: number
  /** What is counted, if a page has several of these. */
  readonly of?: string
  readonly onChange: (packs: number) => void
}

export function Stepper({ packs, most, of, onChange }: StepperProps): ReactNode {
  const { t } = useTexts()
  const label = (text: string): string => (of ? `${text}: ${of}` : text)
  return (
    <div className="stepper">
      <button
        type="button"
        className="round"
        aria-label={label(t('patient.fewer'))}
        disabled={packs <= 1}
        onClick={() => onChange(packs - 1)}
      >
        <Icon name="minus" />
      </button>
      <button
        type="button"
        className="round"
        aria-label={label(t('patient.more'))}
        disabled={packs >= most}
        onClick={() => onChange(packs + 1)}
      >
        <Icon name="plus" />
      </button>
    </div>
  )
}
