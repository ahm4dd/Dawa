import { languages } from '@dawa/i18n'

import type { ChangedDetails } from '@dawa/contracts'

/** Whether there is something to save. Spaces that the server takes away do not count. */
export const isOtherThan = (now: ChangedDetails, typed: ChangedDetails): boolean =>
  typed.phone !== now.phone ||
  languages.some(
    (language) =>
      typed.name[language] !== now.name[language] ||
      typed.address[language] !== now.address[language],
  )
