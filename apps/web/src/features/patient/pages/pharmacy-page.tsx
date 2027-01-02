import { Button, Loader } from '@mantine/core'
import { Navigate, useParams } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Notice } from '@/components/notice'
import { OpeningState } from '@/components/opening'
import { Page } from '@/components/page'
import { PharmacyFacts } from '@/components/pharmacy-facts'
import { Section } from '@/components/section'
import { Entry } from '@/features/patient/components/entry'
import { useAllActivity, usePharmacies } from '@/features/patient/hooks/use-patient'
import { wasAt } from '@/features/patient/lib/earlier'
import { useTexts } from '@/lib/i18n'
import { nameOfPharmacy } from '@/lib/pharmacy-name'

import type { ReactNode } from 'react'

/**
 * A pharmacy where the patient has reserved: the way there, and their own requests. It never says
 * what the pharmacy has (INV-11). To know that, a patient asks.
 */
export function PharmacyPage(): ReactNode {
  const { t } = useTexts()
  const { pharmacyId } = useParams({ from: '/patient/activity/pharmacies/$pharmacyId' })
  const pharmacies = usePharmacies()
  const { all, error, isComplete, tryAgain } = useAllActivity({ isWanted: true })
  const pharmacy = pharmacies.data?.find(({ id }) => id === pharmacyId)
  // The last reservation there is too old, or the demo was reset.
  if (pharmacies.isSuccess && pharmacies.fetchStatus === 'idle' && !pharmacy) {
    return <Navigate to="/patient/activity" replace />
  }
  const failed = pharmacies.error ?? error
  const requests = all.filter((each) => wasAt(each, pharmacyId))
  return (
    <Page
      title={pharmacy ? nameOfPharmacy(pharmacy) : t('pharmacies.title')}
      back="/patient/activity"
      returns
    >
      {failed ? (
        <>
          <ErrorNotice error={failed} />
          <Button
            variant="default"
            size="lg"
            onClick={() => void (pharmacies.error ? pharmacies.refetch() : tryAgain())}
          >
            {t('history.again')}
          </Button>
        </>
      ) : null}
      {pharmacy ? (
        <>
          {pharmacy.current ? (
            <p className="lead">
              <OpeningState openings={pharmacy.current.openings} />
            </p>
          ) : (
            <Notice kind="problem">{t('pharmacies.notThere')}</Notice>
          )}
          <PharmacyFacts pharmacy={{ address: pharmacy.address, ...pharmacy.current }} />
        </>
      ) : null}
      {pharmacy && requests.length > 0 ? (
        <Section title={t('pharmacies.requests')}>
          <div className="rows">
            {requests.map((each) => (
              <Entry
                key={each.request.id}
                activity={each}
                cameFrom={`/patient/activity/pharmacies/${pharmacyId}`}
              />
            ))}
          </div>
        </Section>
      ) : null}
      {failed || (pharmacy && isComplete) ? null : <Loader aria-label={t('app.loading')} />}
    </Page>
  )
}
