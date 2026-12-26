import { languageNames, languages } from '@dawa/i18n'

import { useTexts } from '@/lib/i18n'

import { ChoiceMenu } from './choice-menu'

import type { ReactNode } from 'react'

export function LanguageMenu(): ReactNode {
  const { t, language, setLanguage } = useTexts()
  return (
    <ChoiceMenu
      label={t('app.language')}
      value={language}
      choices={languages.map((value) => ({ value, label: languageNames[value] }))}
      onChoose={setLanguage}
    />
  )
}
