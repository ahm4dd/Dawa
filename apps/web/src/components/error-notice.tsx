import { ApiError } from '@/lib/api'
import { ERROR_TEXTS } from '@/lib/error-texts'
import { useTexts } from '@/lib/i18n'

import { Notice } from './notice'

import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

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
  const key = code === 'wrong-state' && refused ? refused : ERROR_TEXTS[code ?? '']
  return (
    <Notice role="alert" kind="problem">
      {t(key ?? 'error.unexpected')}
    </Notice>
  )
}
