import { direction, languages, messagesIn } from '@dawa/i18n'
import i18next from 'i18next'
import ICU from 'i18next-icu'
import { initReactI18next, useTranslation } from 'react-i18next'

import { tellWorker } from './worker-language'

import type { Language, MessageKey } from '@dawa/i18n'

const STORAGE_KEY = 'dawa.language'

export const isLanguage = (value: string | null): value is Language =>
  languages.some((language) => language === value)

const applyToPage = (language: Language): void => {
  document.documentElement.lang = language
  document.documentElement.dir = direction(language)
}

export async function startI18n(): Promise<void> {
  const stored = localStorage.getItem(STORAGE_KEY)
  const language = isLanguage(stored) ? stored : 'ckb'
  await i18next
    .use(ICU)
    .use(initReactI18next)
    .init({
      lng: language,
      resources: Object.fromEntries(
        languages.map((name) => [name, { translation: messagesIn(name) }]),
      ),
      keySeparator: false,
      nsSeparator: false,
      interpolation: { escapeValue: false },
    })
  applyToPage(language)
  void tellWorker(language)

  // The demo page shows several screens at once. All of them follow one language choice.
  window.addEventListener('storage', ({ key, newValue }) => {
    if (key === STORAGE_KEY && isLanguage(newValue)) {
      applyToPage(newValue)
      void i18next.changeLanguage(newValue)
    }
  })
}

export interface Texts {
  readonly language: Language
  readonly t: (key: MessageKey, values?: Record<string, string | number>) => string
  readonly setLanguage: (language: Language) => void
}

export function useTexts(): Texts {
  const { t, i18n } = useTranslation()
  return {
    language: isLanguage(i18n.language) ? i18n.language : 'ckb',
    t: (key, values) => t(key, values ?? {}),
    setLanguage: (language) => {
      localStorage.setItem(STORAGE_KEY, language)
      applyToPage(language)
      void tellWorker(language)
      void i18n.changeLanguage(language)
    },
  }
}
