import { changedDetails, DETAIL_LENGTHS } from '@dawa/contracts'
import { direction, languages } from '@dawa/i18n'
import { Button, Loader, Textarea, TextInput } from '@mantine/core'
import { Navigate, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { useChangeDetails, useProfile } from '@/features/pharmacy/hooks/use-pharmacy'
import { useCurrentPharmacy, useMay } from '@/features/pharmacy/lib/current-pharmacy'
import { isOtherThan } from '@/features/pharmacy/lib/details'
import { useTexts } from '@/lib/i18n'

import type { PharmacyProfile } from '@dawa/contracts'
import type { Language } from '@dawa/i18n'
import type { ReactNode } from 'react'

const field = { input: 'field', label: 'field__label' }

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

/**
 * Only the fields that somebody has touched. The others follow the server: otherwise a form that was
 * left open would bring an old phone number back.
 */
interface Typed {
  readonly name: Partial<Record<Language, string>>
  readonly address: Partial<Record<Language, string>>
  readonly phone?: string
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
  const [typed, setTyped] = useState<Typed>({ name: {}, address: {} })
  const wanted = {
    name: { ...profile.name, ...typed.name },
    address: { ...profile.address, ...typed.address },
    phone: typed.phone ?? profile.phone,
  }
  const { name, address, phone } = wanted
  const { shape } = changedDetails
  const checked = changedDetails.safeParse(wanted)
  const problem = (part: 'name' | 'address', language: Language): string | null =>
    shape[part].shape[language].safeParse(wanted[part][language]).success
      ? null
      : t('details.missing')
  const isPhone = shape.phone.safeParse(phone).success
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        if (!checked.success) return
        change.mutate(checked.data, { onSuccess: async () => navigate({ to: settings }) })
      }}
    >
      <Section title={t('details.name')}>
        <div className="card">
          {languages.map((language) => (
            <TextInput
              key={language}
              size="lg"
              autoComplete="off"
              lang={language}
              dir={direction(language)}
              maxLength={DETAIL_LENGTHS.name}
              classNames={field}
              label={t(`details.nameIn.${language}`)}
              error={problem('name', language)}
              value={name[language]}
              onChange={({ currentTarget }) =>
                setTyped({ ...typed, name: { ...typed.name, [language]: currentTarget.value } })
              }
            />
          ))}
        </div>
      </Section>
      <Section title={t('pharmacy.address')}>
        <div className="card">
          {languages.map((language) => (
            <Textarea
              key={language}
              size="lg"
              autosize
              minRows={1}
              maxRows={4}
              autoComplete="off"
              lang={language}
              dir={direction(language)}
              maxLength={DETAIL_LENGTHS.address}
              classNames={field}
              label={t(`details.addressIn.${language}`)}
              error={problem('address', language)}
              value={address[language]}
              onChange={({ currentTarget }) =>
                setTyped({
                  ...typed,
                  address: { ...typed.address, [language]: currentTarget.value },
                })
              }
            />
          ))}
        </div>
      </Section>
      <Section title={t('pharmacy.phone')}>
        <div className="card">
          <TextInput
            size="lg"
            type="tel"
            autoComplete="off"
            dir="ltr"
            maxLength={DETAIL_LENGTHS.phone}
            classNames={field}
            aria-label={t('pharmacy.phone')}
            description={isPhone ? t('details.phoneHint') : null}
            error={isPhone ? null : t('details.phoneWrong')}
            value={phone}
            onChange={({ currentTarget }) => setTyped({ ...typed, phone: currentTarget.value })}
          />
        </div>
      </Section>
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
