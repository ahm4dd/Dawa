import { pharmacyRegistration } from '@dawa/contracts'
import { Loader } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'

import { ErrorNotice } from '@/components/error-notice'
import { Section } from '@/components/section'
import { get } from '@/lib/api'
import { day } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { PharmacyRegistration } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

const STANDINGS = {
  'active': 'papers.active',
  'waiting': 'papers.waiting',
  'refused': 'papers.refused',
  'licence-ended': 'papers.licenceEnded',
  'suspended': 'papers.suspended',
  'left': 'papers.left',
} as const satisfies Record<PharmacyRegistration['participation'], MessageKey>

const useRegistration = (pharmacyId: string) =>
  useQuery({
    queryKey: ['people', 'registration', pharmacyId],
    queryFn: async () => get(`/v1/pharmacies/${pharmacyId}/registration`, pharmacyRegistration),
  })

interface FactProps {
  readonly name: MessageKey
  readonly children: ReactNode
}

function Fact({ name, children }: FactProps): ReactNode {
  const { t } = useTexts()
  return (
    <div className="row">
      <dt className="soft">{t(name)}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/** What was written down from the papers, to compare it with them (FR-ADM-002, DR-01). */
export function Registration({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t, language } = useTexts()
  const { data, error } = useRegistration(pharmacyId)
  if (!data) {
    return error ? <ErrorNotice error={error} /> : <Loader aria-label={t('app.loading')} />
  }
  const { number, participation, address, phone, licence, papers } = data
  return (
    <Section title={t('papers.title')}>
      <div className="rows facts">
        <dl>
          <Fact name="papers.number">{number}</Fact>
          <Fact name="papers.state">{t(STANDINGS[participation])}</Fact>
          {licence ? (
            <>
              <Fact name="papers.licence">
                <bdi>{licence.number}</bdi>
              </Fact>
              <Fact name="papers.authority">
                <bdi>{licence.authority}</bdi>
              </Fact>
              <Fact name="papers.until">{day(licence.expiresOn)}</Fact>
            </>
          ) : null}
          {papers ? (
            <>
              <Fact name="papers.legalName">
                <bdi>{papers.legalName}</bdi>
              </Fact>
              <Fact name="papers.owner">
                <bdi>{papers.ownerName}</bdi>
              </Fact>
              <Fact name="papers.syndicate">
                <bdi>{papers.syndicateNumber}</bdi>
              </Fact>
              <Fact name="papers.district">
                <bdi>{papers.district}</bdi>
              </Fact>
              <Fact name="papers.place">
                <bdi dir="ltr">{`${papers.latitude}, ${papers.longitude}`}</bdi>
              </Fact>
            </>
          ) : null}
          <Fact name="pharmacy.address">{address[language]}</Fact>
          <Fact name="pharmacy.phone">
            <bdi dir="ltr">{phone}</bdi>
          </Fact>
        </dl>
      </div>
      {papers ? null : <p className="soft facts__note">{t('papers.none')}</p>}
    </Section>
  )
}
