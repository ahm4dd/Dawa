import { Button, Loader } from '@mantine/core'
import { useState } from 'react'

import { ConfirmSheet } from '@/components/confirm-sheet'
import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineName } from '@/components/medicine-name'
import { RecallFacts } from '@/components/recall-warning'
import { Section } from '@/components/section'
import { useEndRecall, useRecalls } from '@/features/admin/hooks/use-recalls'
import { useLast } from '@/hooks/use-last'
import { useTexts } from '@/lib/i18n'
import { isWhole } from '@/lib/recalls'

import { RecallSheet } from './recall-sheet'

import type { Recall } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** What authorities have recalled (FR-ADM-040). One that has ended stays in the list for a while. */
export function Recalls(): ReactNode {
  const { t } = useTexts()
  const { data, error } = useRecalls()
  const end = useEndRecall()
  const [isNew, setIsNew] = useState(false)
  const [chosen, setChosen] = useState<Recall>()
  const shown = useLast(chosen)
  const close = (): void => {
    setChosen(undefined)
    end.reset()
  }
  const inForce = data?.filter(({ endedAt }) => endedAt === null) ?? []
  const ended = data?.filter(({ endedAt }) => endedAt !== null) ?? []
  return (
    <Section title={t('recall.title')}>
      <p className="soft">{t('recall.hint')}</p>
      <ErrorNotice error={error} />
      {data || error ? null : <Loader aria-label={t('app.loading')} />}
      {data && inForce.length === 0 ? <p className="soft">{t('recall.none')}</p> : null}
      {inForce.length > 0 ? (
        <div className="rows">
          {inForce.map((recall) => (
            <button key={recall.id} type="button" className="row" onClick={() => setChosen(recall)}>
              <Recalled recall={recall} />
              <Icon name="next" size={20} />
            </button>
          ))}
        </div>
      ) : null}
      <Button size="lg" variant="default" onClick={() => setIsNew(true)}>
        {t('recall.new')}
      </Button>
      {ended.length > 0 ? (
        <details>
          <summary>{t('recall.ended')}</summary>
          <div className="rows">
            {ended.map((recall) => (
              <div key={recall.id} className="row">
                <Recalled recall={recall} />
              </div>
            ))}
          </div>
        </details>
      ) : null}
      <RecallSheet opened={isNew} onClose={() => setIsNew(false)} />
      <ConfirmSheet
        title={t('recall.end')}
        text={t(shown && isWhole(shown) ? 'recall.endAll' : 'recall.endSome')}
        yes={t('recall.endYes')}
        opened={chosen !== undefined}
        busy={end.isPending}
        error={end.error}
        onYes={() => {
          if (chosen) end.mutate(chosen.id, { onSuccess: close })
        }}
        onClose={close}
      />
    </Section>
  )
}

function Recalled({ recall }: { readonly recall: Recall }): ReactNode {
  const { t } = useTexts()
  return (
    <MedicineName medicine={recall.medicine} size={44}>
      <strong className="small">
        {t(isWhole(recall) ? 'recall.allPacks' : 'recall.somePacks')}
      </strong>
      <RecallFacts recall={recall} />
    </MedicineName>
  )
}
