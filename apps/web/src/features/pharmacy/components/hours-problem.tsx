import { Notice } from '@/components/notice'
import { useTexts } from '@/lib/i18n'

import type { problemOf } from '@/features/pharmacy/lib/hours'
import type { ReactNode } from 'react'

interface HoursProblemProps {
  readonly problem: ReturnType<typeof problemOf>
  /** P-35 */
  readonly most: number
}

/** Why it cannot be saved. That a time is still missing is easy to see. */
export function HoursProblem({ problem, most }: HoursProblemProps): ReactNode {
  const { t } = useTexts()
  if (problem === 'overlap') return <Notice kind="problem">{t('schedule.overlap')}</Notice>
  if (problem === 'tooMany') {
    return <Notice kind="problem">{t('schedule.tooMany', { count: most })}</Notice>
  }
  return null
}
