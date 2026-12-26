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

/** Latin names keep their own direction inside Kurdish and Arabic text (NFR-LOC-02). */
export function MedicineName({ medicine, size = 60, children }: MedicineNameProps): ReactNode {
  const { t } = useTexts()
  return (
    <div className="named">
      <MedicinePicture medicine={medicine} size={size} />
      <div className="named__text">
        <strong>
          <bdi>{medicine.name}</bdi>
        </strong>
        <span className="soft">
          <bdi>{medicine.strength}</bdi> · {t(`form.${medicine.form}`)}
        </span>
        {children}
      </div>
    </div>
  )
}
