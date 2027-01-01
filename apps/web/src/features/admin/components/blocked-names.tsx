import { useState } from 'react'

import { ConfirmSheet } from '@/components/confirm-sheet'
import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Section } from '@/components/section'
import { When } from '@/components/when'
import { useAllowName, useBlockedNames } from '@/features/admin/hooks/use-typed-names'
import { useLast } from '@/hooks/use-last'
import { useTexts } from '@/lib/i18n'

import type { BlockedName } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** What administrators have blocked, beside the national list (INV-09). */
export function BlockedNames(): ReactNode {
  const { t } = useTexts()
  const { data, error } = useBlockedNames()
  const allow = useAllowName()
  const [chosen, setChosen] = useState<BlockedName>()
  const shown = useLast(chosen)
  const close = (): void => {
    setChosen(undefined)
    allow.reset()
  }
  return (
    <Section title={t('names.blocked')}>
      <p className="soft">{t('names.blockedHint')}</p>
      <ErrorNotice error={error} />
      {data?.length === 0 ? <p className="soft">{t('names.noneBlocked')}</p> : null}
      {data && data.length > 0 ? (
        <div className="rows">
          {data.map((blocked) => (
            <button
              key={blocked.key}
              type="button"
              className="row"
              onClick={() => setChosen(blocked)}
            >
              <span className="row__label limit">
                <bdi className="change__reason">{blocked.name}</bdi>
                <small>
                  <When at={blocked.at} />
                </small>
              </span>
              <Icon name="next" size={20} />
            </button>
          ))}
        </div>
      ) : null}
      <ConfirmSheet
        title={t('names.allow')}
        text={t('names.allowText', { name: shown?.name ?? '' })}
        yes={t('names.allowYes')}
        opened={chosen !== undefined}
        busy={allow.isPending}
        error={allow.error}
        onYes={() => {
          if (chosen) allow.mutate(chosen.key, { onSuccess: close })
        }}
        onClose={close}
      />
    </Section>
  )
}
