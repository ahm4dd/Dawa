import { useTexts } from '@/lib/i18n'

import { MedicinePicture } from './medicine-picture'

import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface MedicineNameProps {
  readonly medicine: Medicine
  readonly size?: number
  /** More lines below the name. */
  readonly children?: ReactNode
}

/**
 * The kind in the language of the reader, and the exact form in the words of the official list,
 * because two forms of one medicine are not the same medicine.
 */
export function ExactForm({ medicine }: { readonly medicine: Medicine }): ReactNode {
  const { form, officialForm, route } = medicine
  const { t, language } = useTexts()
  // "Tablet · Oral" would only repeat itself.
  const exact = [officialForm, officialForm && route === 'Oral' ? '' : route]
    .filter(Boolean)
    .join(' · ')
  if (exact && officialForm && language === 'en') return <bdi>{exact}</bdi>
  return (
    <>
      {t(`form.${form}`)}
      {exact ? (
        <>
          {' · '}
          <bdi>{exact}</bdi>
        </>
      ) : null}
    </>
  )
}

/** Latin names keep their own direction inside Kurdish and Arabic text (NFR-LOC-02). */
export function MedicineName({ medicine, size = 60, children }: MedicineNameProps): ReactNode {
  return (
    <div className="named">
      <MedicinePicture medicine={medicine} size={size} />
      <div className="named__text">
        <strong>
          <bdi>{medicine.name}</bdi>
        </strong>
        {medicine.strength ? (
          <span className="soft">
            <bdi>{medicine.strength}</bdi>
          </span>
        ) : null}
        <span className="soft">
          <ExactForm medicine={medicine} />
        </span>
        {children}
      </div>
    </div>
  )
}
