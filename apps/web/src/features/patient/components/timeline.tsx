import { Icon } from '@/components/icon'
import { shownOf } from '@/components/line-name'
import { Names } from '@/components/medicine-list'
import { Section } from '@/components/section'
import { When } from '@/components/when'
import { HAPPENING_TEXTS, happeningsOf } from '@/features/patient/lib/happenings'
import { useTexts } from '@/lib/i18n'
import { nameOfPharmacy } from '@/lib/pharmacy-name'

import type { IconName } from '@/components/icon'
import type { Happening } from '@/features/patient/lib/happenings'
import type { Activity } from '@/features/patient/lib/request-state'
import type { ReactNode } from 'react'

const SIGNS = {
  'asked': 'requests',
  'offer': 'check',
  'changed': 'check',
  'withdrawn': 'close',
  'none': 'minus',
  'reserved': 'reserved',
  'ready': 'check',
  'collected': 'check',
  'called-off': 'close',
  'refused': 'close',
  'declined': 'warning',
  'lapsed': 'warning',
  'expired': 'activity',
  'cancelled': 'close',
  'stopped': 'warning',
  'closed': 'close',
  'ended': 'activity',
} as const satisfies Record<Happening['kind'], IconName>

/** These are about the request and not about a medicine. */
const ABOUT_ALL = new Set<Happening['kind']>(['asked', 'closed', 'ended'])

/** What happened, when, and at which pharmacy. The newest stands at the end. */
export function Timeline({ activity }: { readonly activity: Activity }): ReactNode {
  const { t } = useTexts()
  const { lines, progress } = activity.request
  const namesOf = (lineIds: readonly string[]) =>
    lines.filter(({ id }) => lineIds.includes(id)).map((line) => shownOf(line, t).name)
  return (
    <Section title={t('patient.history')}>
      <ol className="card timeline">
        {happeningsOf(activity).map(({ key, kind, at, name, lineIds }) => (
          <li key={key} className="enter" data-kind={kind}>
            <span className="timeline__sign">
              <Icon name={SIGNS[kind]} size={16} />
            </span>
            <span className="timeline__text">
              {t(HAPPENING_TEXTS[kind], {
                count: progress.asked,
                pharmacy: name ? nameOfPharmacy({ name }) : '',
              })}
              {/* "It" is clear as long as there is only one medicine. */}
              {lines.length > 1 && !ABOUT_ALL.has(kind) ? <Names names={namesOf(lineIds)} /> : null}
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
