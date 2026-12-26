import { Loader } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineName } from '@/components/medicine-name'
import { Page } from '@/components/page'
import { RollingNumber } from '@/components/rolling-number'
import { Section } from '@/components/section'
import { time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import { useCurrentPharmacy } from './current-pharmacy'
import { RequestCard } from './request-card'
import { useBoard } from './use-pharmacy'

import type { ReactNode } from 'react'

export function RequestsPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const requests = useBoard(id)
  const open = requests.data?.filter(({ answer }) => answer === null) ?? []
  const answered = requests.data?.filter(({ answer }) => answer !== null) ?? []
  return (
    <Page title={t('staff.requests')}>
      <p className="soft lead">{t('pharmacy.name', { number })}</p>
      <ErrorNotice error={requests.error} />
      {requests.isPending ? <Loader aria-label={t('app.loading')} /> : null}
      {requests.data?.length === 0 ? (
        <div className="empty">
          <Icon name="requests" size={44} />
          <p role="status">{t('staff.noRequests')}</p>
        </div>
      ) : null}
      {requests.data?.length ? (
        <p className="tally" role="status">
          <span className="sr">{open.length} </span>
          <RollingNumber value={open.length} size={88} />
          <strong>{t('staff.toAnswer')}</strong>
        </p>
      ) : null}
      {open.map((request) => (
        <RequestCard key={request.id} pharmacyId={id} request={request} />
      ))}
      {answered.length > 0 ? (
        <Section title={t('staff.answered')}>
          <div className="rows">
            {answered.map(({ id: requestId, medicine, packs, answer, askedAt }) => (
              <article key={requestId} className="row enter">
                <MedicineName medicine={medicine}>
                  <span className="soft">
                    {t('packs.count', { packs })} · {time(askedAt)}
                  </span>
                  <span className="verdict" data-good={answer === 'available'}>
                    <Icon name={answer === 'available' ? 'check' : 'close'} size={16} />
                    {t(answer === 'available' ? 'staff.available' : 'staff.unavailable')}
                  </span>
                </MedicineName>
              </article>
            ))}
          </div>
        </Section>
      ) : null}
    </Page>
  )
}
