import { changedDetails } from '@dawa/contracts'
import { Button, Loader } from '@mantine/core'
import { Navigate, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { DetailFields } from '@/components/detail-fields'
import { ErrorNotice } from '@/components/error-notice'
import { Page } from '@/components/page'
import { useChangeDetails, useProfile } from '@/features/pharmacy/hooks/use-pharmacy'
import { useCurrentPharmacy, useMay } from '@/features/pharmacy/lib/current-pharmacy'
import { isOtherThan } from '@/features/pharmacy/lib/details'
import { useTexts } from '@/lib/i18n'

import type { TypedDetails } from '@/components/detail-fields'
import type { PharmacyProfile } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** What patients read of the pharmacy (FR-PHA-018). Only for the owner; the server checks it again. */
export function DetailsPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const { data, error } = useProfile(id)
  const settings = `/pharmacy/${number}/settings`
  if (!useMay('pharmacy.edit')) return <Navigate to={settings} replace />
  return (
    <Page title={t('details.title')} back={settings}>
      <p className="soft lead">{t('details.lead')}</p>
      {data || error ? null : <Loader aria-label={t('app.loading')} />}
      {data ? (
        <DetailsForm pharmacyId={id} profile={data} settings={settings} />
      ) : (
        <ErrorNotice error={error} />
      )}
    </Page>
  )
}

interface DetailsFormProps {
  readonly pharmacyId: string
  /** What is there now, also after somebody has changed it on another device. */
  readonly profile: PharmacyProfile
  readonly settings: string
}

function DetailsForm({ pharmacyId, profile, settings }: DetailsFormProps): ReactNode {
  const { t } = useTexts()
  const navigate = useNavigate()
  const change = useChangeDetails(pharmacyId)
  // Only the fields that somebody has touched. The others follow the server: otherwise a form that
  // was left open would bring an old phone number back.
  const [typed, setTyped] = useState<TypedDetails>({ name: {}, address: {} })
  const wanted = {
    name: { ...profile.name, ...typed.name },
    address: { ...profile.address, ...typed.address },
    phone: typed.phone ?? profile.phone,
  }
  const checked = changedDetails.safeParse(wanted)
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        if (!checked.success) return
        change.mutate(checked.data, { onSuccess: async () => navigate({ to: settings }) })
      }}
    >
      <DetailFields
        shown={wanted}
        typed={typed}
        onType={(part) => setTyped({ ...typed, ...part })}
      />
      <p className="soft">{t('details.papers')}</p>
      <ErrorNotice error={change.error} />
      <Button
        size="lg"
        type="submit"
        loading={change.isPending}
        disabled={!checked.success || !isOtherThan(profile, checked.data)}
      >
        {t('details.save')}
      </Button>
    </form>
  )
}
