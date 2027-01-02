import { useState } from 'react'

import { Icon } from '@/components/icon'
import { Notice } from '@/components/notice'
import { Section } from '@/components/section'
import { Sheet } from '@/components/sheet'
import { DecisionForm } from '@/features/admin/components/decision-form'
import { whyNotYet } from '@/features/admin/lib/standing'
import { useLast } from '@/hooks/use-last'
import { useTexts } from '@/lib/i18n'

import type { PharmacyDecision, PharmacyRegistration } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface Asked {
  readonly decision: PharmacyDecision
  /** As it was read. What others decide meanwhile must not change the question. */
  readonly pharmacy: PharmacyRegistration
}

/** One that is suspended already can only get another reason. */
const wordsOf = ({ decision, pharmacy }: Asked) =>
  decision === 'suspend' && pharmacy.reason ? 'otherReason' : decision

/** What can be decided about it now. The server says what, so that nothing is then refused. */
export function Decisions({ pharmacy }: { readonly pharmacy: PharmacyRegistration }): ReactNode {
  const { t } = useTexts()
  const [asked, setAsked] = useState<Asked>()
  // While the sheet leaves, it still says what it was about.
  const shown = useLast(asked)
  const { may, sameName } = pharmacy
  const why = whyNotYet(pharmacy)
  return (
    <>
      {may.length === 0 ? null : (
        <Section title={t('decide.title')}>
          {may.includes('verify') ? (
            <p className="soft facts__note">{t('decide.compare')}</p>
          ) : null}
          {why ? <Notice>{t(`decide.${why}`)}</Notice> : null}
          {sameName.length > 0 ? (
            <Notice kind="problem">{t('decide.sameName', { numbers: sameName.join(', ') })}</Notice>
          ) : null}
          <div className="rows">
            {may.map((decision) => {
              const words = wordsOf({ decision, pharmacy })
              return (
                <button
                  key={decision}
                  type="button"
                  className="row"
                  onClick={() => setAsked({ decision, pharmacy })}
                >
                  <span className="row__label">
                    {t(`decide.${words}`)}
                    <small>{t(`decide.${words}Hint`)}</small>
                  </span>
                  <Icon name="next" size={20} />
                </button>
              )
            })}
          </div>
        </Section>
      )}
      {/* Apart from the section, which is gone once nothing more can be decided. */}
      <Sheet
        title={shown ? t(`decide.${wordsOf(shown)}`) : ''}
        opened={asked !== undefined}
        onClose={() => setAsked(undefined)}
      >
        {shown ? (
          <DecisionForm key={shown.decision} {...shown} onDone={() => setAsked(undefined)} />
        ) : null}
      </Sheet>
    </>
  )
}
