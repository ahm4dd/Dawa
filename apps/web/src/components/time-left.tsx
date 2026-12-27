import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import { useNow } from '@/hooks/use-now'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

const MINUTE_MS = 60_000

/** How long something is still possible. When the time is over, the page asks how things stand. */
export function TimeLeft({ until }: { readonly until: string }): ReactNode {
  const { t } = useTexts()
  const client = useQueryClient()
  const minutes = Math.ceil((Date.parse(until) - useNow().getTime()) / MINUTE_MS)
  const isOver = minutes <= 0
  useEffect(() => {
    if (isOver) void client.invalidateQueries()
  }, [isOver, client])
  return (
    <time className="left" dateTime={until} title={time(until)} data-soon={minutes <= 5}>
      {minutes > 1 ? t('time.left', { minutes }) : t('time.leftSoon')}
    </time>
  )
}
