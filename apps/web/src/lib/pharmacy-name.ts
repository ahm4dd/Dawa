import { direction } from '@dawa/i18n'
import i18next from 'i18next'

import { isLanguage } from './i18n'

import type { NamedPharmacy } from '@dawa/contracts'

/** The signs that <bdi> stands for, in a text without tags. */
const apart = (text: string): string => `\u2068${text}\u2069`
const OTHER_WAY = { ltr: /\p{Script=Arabic}/u, rtl: /\p{Script=Latin}/u } as const

/**
 * What people call it, in the language of the page (FR-PHA-001). A component that shows it also uses
 * `useTexts`, so it is drawn again when somebody chooses another language. A name that is written in
 * both directions keeps its order inside a sentence (NFR-LOC-02).
 */
export function nameOfPharmacy({ name }: Pick<NamedPharmacy, 'name'>): string {
  const language = isLanguage(i18next.language) ? i18next.language : 'ckb'
  const called = name[language]
  return OTHER_WAY[direction(language)].test(called) ? apart(called) : called
}
