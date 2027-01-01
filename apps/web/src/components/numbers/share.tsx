import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

interface ShareProps {
  readonly part: number
  readonly all: number
  /** What the part is, such as "answered". */
  readonly label: string
  /** What is not in it yet. */
  readonly note: string | null
}

/** "7 of 8", large, and as a line. With nothing to measure yet, only the note is there. Never only a percentage: of three, each is 33 %. */
export function Share({ part, all, label, note }: ShareProps): ReactNode {
  const { t } = useTexts()
  if (all === 0 && note === null) return null
  return (
    <div className="card share">
      {all > 0 ? (
        <>
          <p className="share__text">
            <strong>{t('numbers.ofAll', { part, all })}</strong> {label}
          </p>
          <div className="share__line" aria-hidden>
            <span style={{ inlineSize: `${(part / all) * 100}%` }} />
          </div>
        </>
      ) : null}
      {note ? <p className="soft">{note}</p> : null}
    </div>
  )
}
