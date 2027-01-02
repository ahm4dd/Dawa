import { changedDetails, newPharmacy } from '@dawa/contracts'
import { Button } from '@mantine/core'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { DetailFields } from '@/components/detail-fields'
import { ErrorNotice } from '@/components/error-notice'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { LicenceFields, PaperFields } from '@/features/admin/components/paper-fields'
import { useRegister } from '@/features/admin/hooks/use-registration'
import { licenceFrom, papersFrom, typedPapersOf } from '@/features/admin/lib/papers'
import { useNow } from '@/hooks/use-now'
import { dateKey } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { TypedDetails } from '@/components/detail-fields'
import type { ReactNode } from 'react'

/** An administrator copies a pharmacy from its papers, and another one compares it (FR-PHA-001). */
export function NewPharmacyPage(): ReactNode {
  const { t } = useTexts()
  const navigate = useNavigate()
  const register = useRegister()
  const today = dateKey(useNow())
  const [licence, setLicence] = useState({ number: '', authority: '', expiresOn: '' })
  const [papers, setPapers] = useState(() => typedPapersOf(null))
  const [details, setDetails] = useState<TypedDetails>({ name: {}, address: {} })
  const { shape } = changedDetails
  const wanted = {
    licence: licenceFrom(licence, today),
    papers: papersFrom(papers, null),
    ...details,
  }
  const { data } = newPharmacy.safeParse(wanted)
  // A button that does nothing and does not say why helps nobody on such a long page.
  const missing = [
    wanted.licence ? null : t('register.licence'),
    wanted.papers ? null : t('register.papers'),
    shape.name.safeParse(details.name).success ? null : t('details.name'),
    shape.address.safeParse(details.address).success ? null : t('pharmacy.address'),
    shape.phone.safeParse(details.phone).success ? null : t('pharmacy.phone'),
  ].filter((part) => part !== null)
  return (
    <Page title={t('register.title')} back="/admin/pharmacies">
      <p className="soft lead">{t('register.lead')}</p>
      <form
        className="pickup"
        onSubmit={(event) => {
          event.preventDefault()
          if (!data) return
          register.mutate(data, {
            onSuccess: async (number) =>
              number === undefined
                ? navigate({ to: '/admin/pharmacies', replace: true })
                : navigate({
                    to: '/admin/pharmacies/$number',
                    params: { number: String(number) },
                    replace: true,
                  }),
          })
        }}
      >
        <Section title={t('register.licence')}>
          <div className="card">
            <LicenceFields typed={licence} onType={setLicence} />
          </div>
        </Section>
        <Section title={t('register.papers')}>
          <div className="card">
            <PaperFields typed={papers} now={null} onType={setPapers} />
          </div>
        </Section>
        <DetailFields
          shown={details}
          typed={details}
          onType={(part) => setDetails({ ...details, ...part })}
        />
        <ErrorNotice error={register.error} />
        {missing.length > 0 ? (
          <p className="soft">{t('register.missing', { parts: missing.join(' · ') })}</p>
        ) : null}
        <Button size="lg" type="submit" loading={register.isPending} disabled={!data}>
          {t('register.yes')}
        </Button>
      </form>
    </Page>
  )
}
