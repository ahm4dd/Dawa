import { useState } from 'react'

import { Icon } from '@/components/icon'
import { Sheet } from '@/components/sheet'
import { useLast } from '@/hooks/use-last'
import { useTexts } from '@/lib/i18n'

import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

/** The texts of version `DOCUMENTS` in the contracts. Whoever changes one gives it a new version. */
const TEXTS = {
  privacy: [
    'privacy.draft',
    'privacy.patient',
    'privacy.staff',
    'privacy.device',
    'privacy.sees',
    'privacy.test',
  ],
  terms: ['privacy.draft', 'terms.test', 'terms.advice', 'terms.emergency', 'terms.key'],
} as const satisfies Record<string, readonly MessageKey[]>
type Document = keyof typeof TEXTS

/** Two rows that open the privacy notice and the terms (FR-ACC-008). */
export function Documents(): ReactNode {
  const { t } = useTexts()
  const [open, setOpen] = useState<Document>()
  const last = useLast(open) ?? 'privacy'
  return (
    <>
      <div className="rows">
        {(['privacy', 'terms'] as const).map((name) => (
          <button key={name} type="button" className="row" onClick={() => setOpen(name)}>
            <span className="row__label">{t(`${name}.title`)}</span>
            <Icon name="next" size={20} />
          </button>
        ))}
      </div>
      <Sheet
        title={t(`${last}.title`)}
        opened={open !== undefined}
        onClose={() => setOpen(undefined)}
      >
        <div className="reading">
          {TEXTS[last].map((key) => (
            <p key={key}>{t(key)}</p>
          ))}
        </div>
      </Sheet>
    </>
  )
}
