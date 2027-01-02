import { Loader } from '@mantine/core'
import { Navigate, useParams } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Numbers } from '@/components/numbers/numbers'
import { Page } from '@/components/page'
import { useAllPharmacies } from '@/hooks/use-people'
import { useTexts } from '@/lib/i18n'
import { nameOfPharmacy } from '@/lib/pharmacy-name'

import type { ReactNode } from 'react'

/** The numbers of one pharmacy. Administrators see them also while the study runs (CR-39). */
export function PharmacyNumbersPage(): ReactNode {
  const { t } = useTexts()
  const { number } = useParams({ from: '/admin/pharmacies/$number/numbers' })
  const pharmacies = useAllPharmacies()
  const found = pharmacies.data?.find((each) => String(each.number) === number)
  if (pharmacies.data && !found) return <Navigate to="/admin/pharmacies" replace />
  return (
    <Page title={t('numbers.row')} back={`/admin/pharmacies/${number}`}>
      <p>
        <strong>{found ? nameOfPharmacy(found) : t('pharmacy.name', { number })}</strong>
      </p>
      <p className="soft">{t('numbers.keep')}</p>
      <ErrorNotice error={pharmacies.error} />
      {pharmacies.data || pharmacies.error ? null : <Loader aria-label={t('app.loading')} />}
      {found ? <Numbers pharmacyId={found.id} /> : null}
    </Page>
  )
}
