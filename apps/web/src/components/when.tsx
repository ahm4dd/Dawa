import { useNow } from '@/hooks/use-now'
import { dayAndTime, time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

const MINUTE_MS = 60_000

/** How long ago something was. After an hour the clock says more, and after a day the date. */
export function When({ at }: { readonly at: string }): ReactNode {
  const { t } = useTexts()
  const minutes = Math.floor((useNow().getTime() - Date.parse(at)) / MINUTE_MS)
  let text = dayAndTime(at)
  if (minutes < 1) text = t('time.now')
  else if (minutes < 60) text = t('time.minutes', { minutes })
  else if (minutes < 12 * 60) text = time(at)
  return (
    <time dateTime={at} title={dayAndTime(at)}>
      {text}
    </time>
  )
}
