import { changedDetails, DETAIL_LENGTHS } from '@dawa/contracts'
import { direction, languages } from '@dawa/i18n'
import { Textarea, TextInput } from '@mantine/core'

import { Section } from '@/components/section'
import { useTexts } from '@/lib/i18n'

import type { Language } from '@dawa/i18n'
import type { ReactNode } from 'react'

const field = { input: 'field', label: 'field__label' }

/** What is not there yet, nobody has typed. So it is empty, but not wrong. */
export interface TypedDetails {
  readonly name: Partial<Record<Language, string>>
  readonly address: Partial<Record<Language, string>>
  readonly phone?: string
}

interface DetailFieldsProps {
  readonly shown: TypedDetails
  /** What somebody has just typed. */
  readonly onType: (typed: Partial<TypedDetails>) => void
  /** Only what somebody has touched. Each new text is added to it. */
  readonly typed: TypedDetails
}

/** What patients read of a pharmacy, for its owner and for whoever registers it (FR-PHA-001, 018). */
export function DetailFields({ shown, typed, onType }: DetailFieldsProps): ReactNode {
  const { t } = useTexts()
  const { shape } = changedDetails
  const problem = (part: 'name' | 'address', language: Language): string | null => {
    const text = shown[part][language]
    const isFine = text === undefined || shape[part].shape[language].safeParse(text).success
    return isFine ? null : t('details.missing')
  }
  const isPhone = shown.phone === undefined || shape.phone.safeParse(shown.phone).success
  return (
    <>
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
              value={shown.name[language] ?? ''}
              onChange={({ currentTarget }) =>
                onType({ name: { ...typed.name, [language]: currentTarget.value } })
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
              value={shown.address[language] ?? ''}
              onChange={({ currentTarget }) =>
                onType({ address: { ...typed.address, [language]: currentTarget.value } })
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
            value={shown.phone ?? ''}
            onChange={({ currentTarget }) => onType({ phone: currentTarget.value })}
          />
        </div>
      </Section>
    </>
  )
}
