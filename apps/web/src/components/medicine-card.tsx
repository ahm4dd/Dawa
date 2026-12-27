import { Radio } from '@mantine/core'

import { useTexts } from '@/lib/i18n'

import { Icon } from './icon'
import { ExactForm } from './medicine-name'
import { MedicinePicture } from './medicine-picture'

import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface MedicineCardProps {
  readonly line: Medicine
  /** What the page is called. */
  readonly title: string
  /** One stop for the Tab key; the arrow keys move inside the list. */
  readonly isStop: boolean
}

const plain = (name: string): string => name.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, '')

/** One strength and form of a medicine, to choose. Stands in a `Radio.Group`. */
export function MedicineCard({ line, title, isStop }: MedicineCardProps): ReactNode {
  const { t } = useTexts()
  const { id, name, strength, officialForm, route, form } = line
  // The agency writes some strengths into the name, and some names differ a little.
  const isSameName = plain(name) === plain(title)
  return (
    <Radio.Card
      id={`medicine-${id}`}
      value={id}
      className="medicine"
      aria-label={[name, strength, t(`form.${form}`), officialForm, route]
        .filter(Boolean)
        .join(' ')}
      tabIndex={isStop ? 0 : -1}
    >
      <MedicinePicture medicine={{ name: title, form }} size={44} />
      <span className="named__text">
        <strong>
          <bdi>{strength || name}</bdi>
        </strong>
        <span className="soft">
          <ExactForm medicine={line} />
        </span>
        {strength && !isSameName ? (
          <span className="soft small">
            <bdi>{name}</bdi>
          </span>
        ) : null}
      </span>
      <span className="mark" aria-hidden="true">
        <Icon name="check" size={18} />
      </span>
    </Radio.Card>
  )
}
