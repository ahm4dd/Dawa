import { Button, Menu } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { GlassMenu } from '@/components/glass-menu'
import { Icon } from '@/components/icon'
import { usePause, useProfile, useResume } from '@/features/pharmacy/hooks/use-pharmacy'
import { useNow } from '@/hooks/use-now'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** FR-PHA-020. The last one lasts until the pharmacy resumes. */
const LENGTHS = [15, 30, 60, null] as const

/** What to say about the pause, or undefined while new requests arrive (FR-PHA-021, FR-PHA-023). */
function usePauseText(pharmacyId: string): string | undefined {
  const { t } = useTexts()
  const now = useNow()
  const pause = useProfile(pharmacyId).data?.pause
  if (!pause) return undefined
  if (!pause.until) return t('pause.untilResumed')
  const left = Date.parse(pause.until) - now.getTime()
  if (left <= 0) return undefined
  return t('pause.until', {
    time: time(pause.until),
    minutes: Math.max(1, Math.round(left / 60_000)),
  })
}

/** Reminds the staff on the page with the requests, where a pause is easily forgotten. */
export function PauseNotice({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const text = usePauseText(pharmacyId)
  const resume = useResume(pharmacyId)
  return (
    <>
      {text ? (
        <div className="notice notice--pause enter">
          <Icon name="pause" />
          <p role="status">{text}</p>
          <button
            type="button"
            className="menu__button"
            disabled={resume.isPending}
            onClick={() => resume.mutate()}
          >
            {t('pause.resume')}
          </button>
        </div>
      ) : null}
      <ErrorNotice error={resume.error} />
    </>
  )
}

export function PauseSettings({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const text = usePauseText(pharmacyId)
  const pause = usePause(pharmacyId)
  const resume = useResume(pharmacyId)
  return (
    <section className="card" aria-label={t('pause.title')}>
      <div>
        <strong className="card__title">{t('pause.title')}</strong>
        <p role="status">{text ?? t('pause.running')}</p>
        <p className="soft">{t('pause.hint')}</p>
      </div>
      {text ? (
        <Button size="lg" loading={resume.isPending} onClick={() => resume.mutate()}>
          {t('pause.resume')}
        </Button>
      ) : (
        <GlassMenu
          target={
            <Button size="lg" variant="default" disabled={pause.isPending}>
              {t('pause.start')}
            </Button>
          }
        >
          {LENGTHS.map((minutes) => (
            <Menu.Item key={minutes} onClick={() => pause.mutate(minutes)}>
              {minutes ? t('pause.minutes', { minutes }) : t('pause.open')}
            </Menu.Item>
          ))}
        </GlassMenu>
      )}
      <ErrorNotice error={pause.error ?? resume.error} />
    </section>
  )
}
