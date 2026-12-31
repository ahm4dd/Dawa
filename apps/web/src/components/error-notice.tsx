import { ApiError } from '@/lib/api'
import { serverNow } from '@/lib/clock'
import { ERROR_TEXTS } from '@/lib/error-texts'
import { dateKey, dayAndTime, minuteAfter, time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import { Notice } from './notice'

import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

interface ErrorNoticeProps {
  readonly error: Error | null
  /** A better text for one place, instead of "this has already changed". */
  readonly refused?: MessageKey
  /** Which of several things on the page is meant. */
  readonly about?: string | undefined
}

/** Says what went wrong and what to do, without technical codes (NFR-USE-04). */
export function ErrorNotice({ error, refused, about }: ErrorNoticeProps): ReactNode {
  const { t } = useTexts()
  if (!error) return null
  const code = error instanceof ApiError ? error.code : undefined
  const key = code === 'wrong-state' && refused ? refused : ERROR_TEXTS[code ?? '']
  const until = error instanceof ApiError && error.until ? minuteAfter(error.until) : undefined
  const isToday = until && dateKey(new Date(until)) === dateKey(serverNow())
  return (
    <Notice role="alert" kind="problem">
      {about ? (
        <>
          <strong>
            <bdi>{about}</bdi>
          </strong>
          {': '}
        </>
      ) : null}
      {t(key ?? 'error.unexpected')}
      {until ? ` ${t('error.until', { when: isToday ? time(until) : dayAndTime(until) })}` : null}
    </Notice>
  )
}
