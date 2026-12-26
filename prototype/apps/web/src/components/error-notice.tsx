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
  'no-pharmacy-available': 'error.noPharmacy',
}

interface ErrorNoticeProps {
  readonly error: Error | null
  /** A better text for one place, instead of "this has already changed". */
  readonly refused?: MessageKey
}

/** Says what went wrong and what to do, without technical codes (NFR-USE-04). */
export function ErrorNotice({ error, refused }: ErrorNoticeProps): ReactNode {
  const { t } = useTexts()
  if (!error) return null
  const code = error instanceof ApiError ? error.code : undefined
  const key = code === 'wrong-state' && refused ? refused : TEXTS[code ?? '']
  return (
    <Notice role="alert" kind="problem">
      {t(key ?? 'error.unexpected')}
    </Notice>
  )
}
