import { Loader } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { Notice } from '@/components/notice'
import { Section } from '@/components/section'
import { Decisions } from '@/features/admin/components/decisions'
import { useRegistration } from '@/features/admin/hooks/use-registration'
import { STANDINGS } from '@/features/admin/lib/standing'
import { day } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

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
  const { number, participation, reason, decidedBy, address, phone, licence, papers, hasHours } =
    data
  return (
    <>
      <Section title={t('papers.title')}>
        <div className="rows facts">
          <dl>
            <Fact name="papers.number">{number}</Fact>
            <Fact name="papers.state">{t(STANDINGS[participation])}</Fact>
            {reason ? <Fact name="papers.reason">{t(`decide.${reason}`)}</Fact> : null}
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
            {decidedBy ? (
              <Fact name="papers.decidedBy">
                <bdi>{decidedBy}</bdi>
              </Fact>
            ) : null}
          </dl>
        </div>
        {papers ? null : <p className="soft facts__note">{t('papers.none')}</p>}
      </Section>
      {hasHours || participation === 'refused' || participation === 'left' ? null : (
        <Notice>{t('papers.noHours')}</Notice>
      )}
      <Decisions pharmacy={data} />
    </>
  )
}
