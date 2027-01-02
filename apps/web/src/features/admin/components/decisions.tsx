import { useState } from 'react'

import { Icon } from '@/components/icon'
import { Notice } from '@/components/notice'
import { Section } from '@/components/section'
import { Sheet } from '@/components/sheet'
import { DecisionForm } from '@/features/admin/components/decision-form'
import { useLast } from '@/hooks/use-last'
import { useTexts } from '@/lib/i18n'

import type { PharmacyDecision, PharmacyRegistration } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** What can be decided about it now. The server says what, so that nothing is then refused. */
export function Decisions({ pharmacy }: { readonly pharmacy: PharmacyRegistration }): ReactNode {
  const { t } = useTexts()
  const [asked, setAsked] = useState<PharmacyDecision>()
  // While the sheet leaves, it still says what it was about.
  const shown = useLast(asked)
  const { may, participation, reason, papers, isOwnDecision, sameName } = pharmacy
  const isWaiting = participation === 'waiting'
  const wordsOf = (decision: PharmacyDecision) =>
    decision === 'suspend' && reason ? 'otherReason' : decision
  return may.length === 0 ? null : (
    <Section title={t('decide.title')}>
      {isWaiting && may.includes('verify') ? (
        <p className="soft facts__note">{t('decide.compare')}</p>
      ) : null}
      {isWaiting && papers && !may.includes('verify') ? (
        <Notice>{t(isOwnDecision ? 'decide.somebodyElse' : 'decide.ended')}</Notice>
      ) : null}
      {sameName.length > 0 ? (
        <Notice kind="problem">{t('decide.sameName', { numbers: sameName.join(', ') })}</Notice>
      ) : null}
      <div className="rows">
        {may.map((decision) => (
          <button key={decision} type="button" className="row" onClick={() => setAsked(decision)}>
            <span className="row__label">
              {t(`decide.${wordsOf(decision)}`)}
              <small>{t(`decide.${wordsOf(decision)}Hint`)}</small>
            </span>
            <Icon name="next" size={20} />
          </button>
        ))}
      </div>
      <Sheet
        title={shown ? t(`decide.${wordsOf(shown)}`) : ''}
        opened={asked !== undefined}
        onClose={() => setAsked(undefined)}
      >
        {shown ? (
          <DecisionForm
            key={shown}
            decision={shown}
            pharmacy={pharmacy}
            onDone={() => setAsked(undefined)}
          />
        ) : null}
      </Sheet>
    </Section>
  )
}
