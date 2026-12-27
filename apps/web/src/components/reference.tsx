import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** What people can say on the phone about a request (FR-REQ-011). It says nothing about the patient. */
export function Reference({ reference }: { readonly reference: string }): ReactNode {
  const { t } = useTexts()
  return (
    <span>
      {t('request.reference')} <bdi className="reference">{reference}</bdi>
    </span>
  )
}
