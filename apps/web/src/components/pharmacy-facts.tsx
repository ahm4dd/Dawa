import { useTexts } from '@/lib/i18n'

import type { PharmacyDetails } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** Address, hours and phone. The phone is plain text, because the number is invented. */
export function PharmacyFacts({ pharmacy }: { readonly pharmacy: PharmacyDetails }): ReactNode {
  const { t, language } = useTexts()
  const { address, hours, phone } = pharmacy
  return (
    <div>
      <dl className="rows facts">
        <div className="row">
          <dt className="soft">{t('pharmacy.address')}</dt>
          <dd>{address[language]}</dd>
        </div>
        <div className="row">
          <dt className="soft">{t('pharmacy.hours')}</dt>
          <dd>
            <bdi dir="ltr">
              {hours.opens} – {hours.closes}
            </bdi>
          </dd>
        </div>
        <div className="row">
          <dt className="soft">{t('pharmacy.phone')}</dt>
          <dd>
            <bdi dir="ltr">{phone}</bdi>
          </dd>
        </div>
      </dl>
      <p className="soft facts__note">{t('pharmacy.invented')}</p>
    </div>
  )
}
