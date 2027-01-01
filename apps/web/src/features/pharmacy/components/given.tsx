import { nameOf } from '@/components/line-name'
import { useTexts } from '@/lib/i18n'

import type { PharmacyRequest } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** What a pharmacy has offered, where that is not simply what was asked for (BR-01). */
export function Given({ line }: { readonly line: PharmacyRequest['lines'][number] }): ReactNode {
  const { t } = useTexts()
  const { answer, offered, packs } = line
  if (answer === 'alternative' && offered) {
    return (
      <span className="chosen">
        <bdi>{nameOf(offered, t)}</bdi> · {t('packs.count', { packs: offered.packs })}
      </span>
    )
  }
  if (answer === 'partial' && offered) {
    return <span className="chosen">{t('packs.of', { packs: offered.packs, all: packs })}</span>
  }
  return null
}
