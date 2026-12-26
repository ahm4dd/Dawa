import { ApiError } from '@/lib/api'
import { useTexts } from '@/lib/i18n'

import { Notice } from './notice'

import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

const TEXTS: Record<string, MessageKey> = {
  'offline': 'error.offline',
  'code-unknown': 'error.code',
  'already-answered': 'error.changed',
  'already-reserved': 'error.changed',
  'not-offered': 'error.changed',
  'wrong-state': 'error.changed',
  'not-found': 'error.changed',
}

/** Says what went wrong and what to do, without technical codes (NFR-USE-04). */
export function ErrorNotice({ error }: { readonly error: Error | null }): ReactNode {
  const { t } = useTexts()
  if (!error) return null
  const key = error instanceof ApiError ? TEXTS[error.code] : undefined
  return (
    <Notice role="alert" kind="problem">
      {t(key ?? 'error.unexpected')}
    </Notice>
  )
}
