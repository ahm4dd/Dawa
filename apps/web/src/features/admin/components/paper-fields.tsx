import { PAPER_LENGTH } from '@dawa/contracts'
import { TextInput } from '@mantine/core'
import { useState } from 'react'

import { placeFrom } from '@/features/admin/lib/papers'
import { useNow } from '@/hooks/use-now'
import { dateKey } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { TypedLicence, TypedPapers } from '@/features/admin/lib/papers'
import type { PharmacyRegistration } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

const field = { input: 'field', label: 'field__label' }

interface LineProps {
  readonly label: MessageKey
  readonly most: number
  readonly value: string
  readonly onType: (text: string) => void
}

/** It can be in any of the three languages, so the text itself says in which direction it runs. */
function Line({ label, most, value, onType }: LineProps): ReactNode {
  const { t } = useTexts()
  const [isTouched, setIsTouched] = useState(false)
  return (
    <TextInput
      size="lg"
      autoComplete="off"
      maxLength={most}
      classNames={field}
      dir={value ? 'auto' : undefined}
      label={t(label)}
      value={value}
      error={isTouched && value.trim() === '' ? t('papers.needed') : null}
      onChange={({ currentTarget }) => {
        setIsTouched(true)
        onType(currentTarget.value)
      }}
    />
  )
}

interface FieldsProps<Typed> {
  readonly typed: Typed
  readonly onType: (typed: Typed) => void
}

/** What stands on the licence (FR-PHA-001, FR-PHA-009). */
export function LicenceFields({ typed, onType }: FieldsProps<TypedLicence>): ReactNode {
  const { t } = useTexts()
  const today = dateKey(useNow())
  const { number, authority, expiresOn } = typed
  const hasEnded = expiresOn !== '' && expiresOn < today
  return (
    <>
      <Line
        label="papers.licence"
        most={60}
        value={number}
        onType={(text) => onType({ ...typed, number: text })}
      />
      <Line
        label="papers.authority"
        most={120}
        value={authority}
        onType={(text) => onType({ ...typed, authority: text })}
      />
      <TextInput
        size="lg"
        type="date"
        min={today}
        max="2100-01-01"
        classNames={field}
        label={t('papers.until')}
        error={hasEnded ? t('papers.licenceOver') : null}
        value={expiresOn}
        onChange={({ currentTarget }) => onType({ ...typed, expiresOn: currentTarget.value })}
      />
    </>
  )
}

/** What stands in the other papers (FR-PHA-001, DR-01). */
export function PaperFields({
  typed,
  now,
  onType,
}: FieldsProps<TypedPapers> & { readonly now: PharmacyRegistration['papers'] }): ReactNode {
  const { t } = useTexts()
  const { place } = typed
  const isPlace = place === '' || placeFrom(place, now) !== undefined
  const line = (part: keyof TypedPapers, label: MessageKey): ReactNode => (
    <Line
      label={label}
      most={PAPER_LENGTH}
      value={typed[part]}
      onType={(text) => onType({ ...typed, [part]: text })}
    />
  )
  return (
    <>
      {line('legalName', 'papers.legalName')}
      {line('ownerName', 'papers.owner')}
      {line('syndicateNumber', 'papers.syndicate')}
      {line('district', 'papers.district')}
      <TextInput
        size="lg"
        autoComplete="off"
        maxLength={80}
        classNames={field}
        dir="ltr"
        label={t('papers.place')}
        description={isPlace ? t('papers.placeHint') : null}
        error={isPlace ? null : t('papers.placeWrong')}
        value={place}
        onChange={({ currentTarget }) => onType({ ...typed, place: currentTarget.value })}
      />
    </>
  )
}
