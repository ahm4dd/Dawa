import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import { EVERY_MS, useNow } from '@/hooks/use-now'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

const MINUTE_MS = 60_000

/** How long something is still possible. When the time is over, the page asks how things stand. */
export function TimeLeft({ until }: { readonly until: string }): ReactNode {
  const { t } = useTexts()
  const client = useQueryClient()
  const left = Date.parse(until) - useNow().getTime()
  const isOver = left <= 0
  // Rather a moment too few than "121 minutes" of two hours, because the time here is a bit old.
  const minutes = Math.ceil((left - EVERY_MS) / MINUTE_MS)
  useEffect(() => {
    if (isOver) void client.invalidateQueries()
  }, [isOver, client])
  return (
    <time className="left" dateTime={until} title={time(until)} data-soon={minutes <= 5}>
      {minutes > 1 ? t('time.left', { minutes }) : t('time.leftSoon')}
    </time>
  )
}
