import { useTexts } from '@/lib/i18n'

import { MedicineName } from './medicine-name'
import { MedicinePicture } from './medicine-picture'

import type { Texts } from '@/lib/i18n'
import type { Medicine, TypedName } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** What somebody asks for: a medicine of the list, or a name that is not in it (FR-REQ-017). */
export interface Asked {
  readonly medicine: Medicine | null
  /** Together with no medicine, null means that the typed text was deleted after `P-69` days. */
  readonly typed?: TypedName | null
}

/** Enough for a picture and one line of text. */
export type Shown = Pick<Medicine, 'name' | 'strength' | 'form'>

export function shownOf({ medicine, typed }: Asked, t: Texts['t']): Shown {
  if (medicine) return medicine
  // The form was typed too, and nobody has checked it, so the picture says nothing about it.
  return {
    name: typed?.name ?? t('typed.deleted'),
    strength: typed?.strength ?? '',
    form: 'other',
  }
}

/** Name and strength in one text, for example for a screen reader. */
export const nameOf = (asked: Asked, t: Texts['t']): string => {
  const { name, strength } = shownOf(asked, t)
  return [name, strength].filter(Boolean).join(' ')
}

interface LineNameProps {
  readonly line: Asked
  readonly size?: number
  /** More lines below the name. */
  readonly children?: ReactNode
}

/** A typed name always says that it is one, so that nobody takes it for a checked medicine. */
export function LineName({ line, size = 60, children }: LineNameProps): ReactNode {
  const { t } = useTexts()
  const { medicine, typed } = line
  if (medicine) {
    return (
      <MedicineName medicine={medicine} size={size}>
        {children}
      </MedicineName>
    )
  }
  const shown = shownOf(line, t)
  return (
    <div className="named">
      <MedicinePicture medicine={shown} size={size} />
      <div className="named__text">
        <strong>
          <bdi>{shown.name}</bdi>
        </strong>
        {[typed?.strength, typed?.form].map((text) =>
          text ? (
            <span key={text} className="soft">
              <bdi>{text}</bdi>
            </span>
          ) : null,
        )}
        {typed ? <span className="soft small">{t('typed.mark')}</span> : null}
        {children}
      </div>
    </div>
  )
}
