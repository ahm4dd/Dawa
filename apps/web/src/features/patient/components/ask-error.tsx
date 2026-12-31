import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { ApiError } from '@/lib/api'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** Why nobody was asked, and the way to what the patient has already (FR-ABU-002, FR-ABU-003). */
export function AskError({ error }: { readonly error: Error | null }): ReactNode {
  const { t } = useTexts()
  const { code, requestId } = error instanceof ApiError ? error : {}
  return (
    <>
      <ErrorNotice error={error} />
      {requestId ? (
        <Link to="/patient/activity/$requestId" params={{ requestId }} className="quiet-link">
          {t('patient.openEarlier')}
        </Link>
      ) : null}
      {code === 'too-many-open' ? (
        <Link to="/patient/activity" className="quiet-link">
          {t('patient.openAll')}
        </Link>
      ) : null}
    </>
  )
}
