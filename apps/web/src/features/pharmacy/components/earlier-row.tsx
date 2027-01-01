import { Icon } from '@/components/icon'
import { LineName } from '@/components/line-name'
import { Reference } from '@/components/reference'
import { When } from '@/components/when'
import { useTexts } from '@/lib/i18n'

import { Given } from './given'

import type { Answer, PharmacyRequest } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

const ANSWERS = {
  'available': 'staff.available',
  'partial': 'staff.some',
  'alternative': 'staff.available',
  'unlisted': 'staff.unlisted',
  'unavailable': 'staff.unavailable',
  'not-askable': 'staff.notAskable',
} as const satisfies Record<Answer, MessageKey>

const GOOD_NEWS: ReadonlySet<Answer | null> = new Set([
  'available',
  'partial',
  'alternative',
  'unlisted',
])

/** A closed request with the answers of this pharmacy. Nothing can be changed any more. */
export function EarlierRow({ request }: { readonly request: PharmacyRequest }): ReactNode {
  const { t } = useTexts()
  const { lines, askedAt, reference } = request
  return (
    <article className="row enter">
      <div className="together">
        {lines.map((line) => {
          const isGood = GOOD_NEWS.has(line.answer)
          return (
            <LineName key={line.id} line={line}>
              <span className="soft">{t('packs.count', { packs: line.packs })}</span>
              <Given line={line} />
              <span className="verdict" data-good={isGood}>
                {line.answer ? <Icon name={isGood ? 'check' : 'close'} size={16} /> : null}
                {t(line.answer ? ANSWERS[line.answer] : 'earlier.noAnswer')}
              </span>
            </LineName>
          )
        })}
        <p className="soft small">
          <Reference reference={reference} /> · <When at={askedAt} />
        </p>
      </div>
    </article>
  )
}
