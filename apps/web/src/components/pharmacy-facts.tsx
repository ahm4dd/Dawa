import { useTexts } from '@/lib/i18n'

import { OpeningWeek } from './opening'

import type { PharmacyDetails } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** Address, hours and phone. The phone is plain text, because the number is invented. */
export function PharmacyFacts({ pharmacy }: { readonly pharmacy: PharmacyDetails }): ReactNode {
  const { t, language } = useTexts()
  const { address, openings, phone } = pharmacy
  return (
    <div>
      <div className="rows facts">
        <OpeningWeek openings={openings} />
        <dl>
          <div className="row">
            <dt className="soft">{t('pharmacy.address')}</dt>
            <dd>{address[language]}</dd>
          </div>
          <div className="row">
            <dt className="soft">{t('pharmacy.phone')}</dt>
            <dd>
              <bdi dir="ltr">{phone}</bdi>
            </dd>
          </div>
        </dl>
      </div>
      <p className="soft facts__note">{t('pharmacy.invented')}</p>
    </div>
  )
}
