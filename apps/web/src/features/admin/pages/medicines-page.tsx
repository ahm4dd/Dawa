import { Loader } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { BlockedNames } from '@/features/admin/components/blocked-names'
import { TypedNameSheet, TypedNameText } from '@/features/admin/components/typed-name-sheet'
import { useTypedNames } from '@/features/admin/hooks/use-typed-names'
import { useTexts } from '@/lib/i18n'

import type { TypedNameToCheck } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** What patients have typed because the list does not have it (FR-CAT-021). */
export function MedicinesPage(): ReactNode {
  const { t } = useTexts()
  const { data, error } = useTypedNames()
  const [chosen, setChosen] = useState<TypedNameToCheck>()
  return (
    <Page title={t('admin.medicines')}>
      <Section title={t('names.waiting')}>
        <p className="soft">{t('names.waitingHint')}</p>
        <ErrorNotice error={error} />
        {data || error ? null : <Loader aria-label={t('app.loading')} />}
        {data?.length === 0 ? <p className="soft">{t('names.noneWaiting')}</p> : null}
        {data && data.length > 0 ? (
          <div className="rows">
            {data.map((typed) => (
              <button
                key={typed.key}
                type="button"
                className="row"
                onClick={() => setChosen(typed)}
              >
                <TypedNameText typed={typed} />
                <Icon name="next" size={20} />
              </button>
            ))}
          </div>
        ) : null}
      </Section>
      <BlockedNames />
      <TypedNameSheet typed={chosen} onClose={() => setChosen(undefined)} />
    </Page>
  )
}
