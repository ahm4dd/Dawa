import i18next from 'i18next'

import { isLanguage } from './i18n'

import type { NamedPharmacy } from '@dawa/contracts'

/**
 * What people call it, in the language of the page (FR-PHA-001). A component that shows it also uses
 * `useTexts`, so it is drawn again when somebody chooses another language.
 */
export const nameOfPharmacy = ({ name }: Pick<NamedPharmacy, 'name'>): string =>
  name[isLanguage(i18next.language) ? i18next.language : 'ckb']
