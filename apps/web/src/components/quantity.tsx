import { VisuallyHidden } from '@mantine/core'

import { useTexts } from '@/lib/i18n'

import { RollingNumber } from './rolling-number'

import type { ReactNode } from 'react'

interface QuantityProps {
  readonly packs: number
  readonly size?: number
}

/** "2 packs", with a large 2. Arabic says "two packs" in one word, so the number stands alone. */
export function Quantity({ packs, size = 60 }: QuantityProps): ReactNode {
  const { t } = useTexts()
  const text = t('packs.count', { packs })
  return (
    <span>
      <VisuallyHidden>{text}</VisuallyHidden>
      <span className="quantity" aria-hidden="true">
        <RollingNumber value={packs} size={size} />
        <span className="quantity__unit">{text.replace(String(packs), '').trim()}</span>
      </span>
    </span>
  )
}
