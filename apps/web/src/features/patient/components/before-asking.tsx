import { Icon } from '@/components/icon'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** For the button below, so that a screen reader says it there too. */
export const BEFORE_ASKING = 'before-asking'

/** What a patient has to know before each question (FR-REQ-016, DR-03, DR-12). */
export function BeforeAsking(): ReactNode {
  const { t } = useTexts()
  return (
    <ul id={BEFORE_ASKING} className="before">
      <li>
        <Icon name="warning" size={18} />
        {t('ask.emergency')}
      </li>
      <li>
        <Icon name="prescription" size={18} />
        {t('ask.prescription')}
      </li>
    </ul>
  )
}
