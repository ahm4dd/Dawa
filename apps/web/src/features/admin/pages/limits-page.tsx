import { Loader } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { LimitChanges } from '@/features/admin/components/limit-changes'
import { LimitSheet } from '@/features/admin/components/limit-sheet'
import { useLimitTexts } from '@/features/admin/hooks/use-limit-texts'
import { useLimits } from '@/features/admin/hooks/use-limits'
import { grouped } from '@/features/admin/lib/limits'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** The limits and times that count for everyone (FR-ADM-020 to 022, UC-53). */
export function LimitsPage(): ReactNode {
  const { t } = useTexts()
  const { name, amount } = useLimitTexts()
  const { data, error } = useLimits()
  const [chosen, setChosen] = useState<string>()
  const limits = data?.parameters ?? []
  return (
    <Page title={t('limits.title')} back="/admin/settings">
      <ErrorNotice error={error} />
      {data || error ? null : <Loader aria-label={t('app.loading')} />}
      {grouped(limits).map(({ group, limits: inGroup }) => (
        <Section key={group} title={t(`limits.${group}`)}>
          <div className="rows">
            {inGroup.map(({ id, value, standard, unit }) => (
              <button key={id} type="button" className="row" onClick={() => setChosen(id)}>
                <span className="row__label limit">
                  {name(id)}
                  <strong>{amount(value, unit)}</strong>
                  {value === standard ? null : (
                    <small>{t('limits.standard', { amount: amount(standard, unit) })}</small>
                  )}
                </span>
                <Icon name="next" size={20} />
              </button>
            ))}
          </div>
        </Section>
      ))}
      {data ? <LimitChanges limits={limits} /> : null}
      <LimitSheet
        limit={limits.find(({ id }) => id === chosen)}
        version={data?.version ?? 0}
        onClose={() => setChosen(undefined)}
      />
    </Page>
  )
}
