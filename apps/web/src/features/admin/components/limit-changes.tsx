import { ErrorNotice } from '@/components/error-notice'
import { Section } from '@/components/section'
import { When } from '@/components/when'
import { useLimitTexts } from '@/features/admin/hooks/use-limit-texts'
import { useLimitChanges } from '@/features/admin/hooks/use-limits'
import { useTexts } from '@/lib/i18n'

import type { Parameter } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** Who has changed what, when and why (FR-ADM-022). */
export function LimitChanges({ limits }: { readonly limits: readonly Parameter[] }): ReactNode {
  const { t } = useTexts()
  const { name, amount } = useLimitTexts()
  const { data, error } = useLimitChanges()
  // What came with a new version of Dawa was decided by nobody here.
  const changes = data?.filter(({ isMigration }) => !isMigration)
  return (
    <Section title={t('limits.changes')}>
      <ErrorNotice error={error} />
      {changes?.length === 0 ? <p className="soft">{t('limits.noChanges')}</p> : null}
      {changes && changes.length > 0 ? (
        <ul className="rows">
          {changes.map(({ version, at, by, reason, changes: values }) => (
            <li key={version} className="row row--tall">
              {values.map(({ id, from, to }) => {
                const unit = limits.find((each) => each.id === id)?.unit ?? 'count'
                return (
                  <span key={id} className="row__label">
                    {name(id)}
                    <small>
                      {from === null
                        ? amount(to, unit)
                        : t('limits.change', { from: amount(from, unit), to: amount(to, unit) })}
                    </small>
                  </span>
                )
              })}
              <bdi className="change__reason">{reason}</bdi>
              <span className="soft">
                <bdi>{by ?? t('limits.nobody')}</bdi> · <When at={at} />
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </Section>
  )
}
