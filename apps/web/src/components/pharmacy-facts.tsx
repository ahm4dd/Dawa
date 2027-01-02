import { isDemo } from '@/lib/demo-actor'
import { useTexts } from '@/lib/i18n'

import { OpeningWeek } from './opening'

import type { PharmacyDetails } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface PharmacyFactsProps {
  /** One that does not take part has only its address. */
  readonly pharmacy: Pick<PharmacyDetails, 'address'> &
    Partial<Pick<PharmacyDetails, 'openings' | 'phone'>>
}

/** Address, hours and phone. In the demo, nobody can dial the number. */
export function PharmacyFacts({ pharmacy }: PharmacyFactsProps): ReactNode {
  const { t, language } = useTexts()
  const { address, openings, phone } = pharmacy
  return (
    <div>
      <div className="rows facts">
        {openings ? <OpeningWeek openings={openings} /> : null}
        <dl>
          <div className="row">
            <dt className="soft">{t('pharmacy.address')}</dt>
            <dd>{address[language]}</dd>
          </div>
          {phone ? (
            <div className="row">
              <dt className="soft">{t('pharmacy.phone')}</dt>
              <dd>
                <bdi dir="ltr">{phone}</bdi>
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
      {phone && isDemo() ? <p className="soft facts__note">{t('pharmacy.invented')}</p> : null}
    </div>
  )
}
