import { Icon } from '@/components/icon'
import { Section } from '@/components/section'
import { When } from '@/components/when'
import { useTexts } from '@/lib/i18n'

import { HAPPENING_TEXTS, happeningsOf } from './happenings'

import type { Activity, Happening } from './happenings'
import type { IconName } from '@/components/icon'
import type { ReactNode } from 'react'

const SIGNS = {
  asked: 'requests',
  offer: 'check',
  withdrawn: 'close',
  none: 'minus',
  reserved: 'reserved',
  ready: 'check',
  collected: 'check',
  declined: 'warning',
  cancelled: 'close',
  stopped: 'warning',
  closed: 'close',
  ended: 'activity',
} as const satisfies Record<Happening['kind'], IconName>

/** What happened, when, and at which pharmacy. The newest stands at the end. */
export function Timeline({ activity }: { readonly activity: Activity }): ReactNode {
  const { t } = useTexts()
  return (
    <Section title={t('patient.history')}>
      <ol className="card timeline">
        {happeningsOf(activity).map(({ key, kind, at, pharmacy = 0 }) => (
          <li key={key} className="enter" data-kind={kind}>
            <span className="timeline__sign">
              <Icon name={SIGNS[kind]} size={16} />
            </span>
            <span className="timeline__text">
              {t(HAPPENING_TEXTS[kind], {
                count: activity.request.progress.asked,
                pharmacy: t('pharmacy.name', { number: pharmacy }),
              })}
            </span>
            {at ? (
              <span className="soft">
                <When at={at} />
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </Section>
  )
}
