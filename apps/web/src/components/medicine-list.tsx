import { useTexts } from '@/lib/i18n'

import { LineName } from './line-name'
import { When } from './when'

import type { Asked } from './line-name'
import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface ShortNamesProps {
  readonly medicines: readonly (Pick<Medicine, 'name'> & { readonly packs?: number | undefined })[]
}

/**
 * "Metformin, 2 packs" or "Metformin and 2 more", where there is room for one line. Several
 * medicines have different numbers, and one of them alone would be misread.
 */
export function ShortNames({ medicines }: ShortNamesProps): ReactNode {
  const { t } = useTexts()
  const [first, ...others] = medicines
  const packs = others.length === 0 ? first?.packs : undefined
  return (
    <span className="short">
      <bdi>{first?.name}</bdi>
      {packs === undefined ? null : (
        <span className="soft">
          {/* For a screen reader, which reads the two as one text. */}{' '}
          {t('packs.count', { packs })}
        </span>
      )}
      {others.length > 0 ? (
        <span>
          {/* For a screen reader, which reads the two as one text. */}{' '}
          {t('medicines.more', { count: others.length })}
        </span>
      ) : null}
    </span>
  )
}

/** All names, each with its own direction (NFR-LOC-02). */
export function Names({ names }: { readonly names: readonly string[] }): ReactNode {
  return (
    <span className="soft names">
      {names.map((name, index) => (
        // Two strengths of one medicine have the same name.
        // oxlint-disable-next-line react/no-array-index-key
        <span key={index}>
          <bdi>{name}</bdi>
          {index < names.length - 1 ? ' ·' : null}
        </span>
      ))}
    </span>
  )
}

interface MedicineListProps {
  readonly medicines: readonly (Asked & { readonly packs: number })[]
  /** When it happened, for all of them. */
  readonly at: string
  /** Below the last one. */
  readonly children?: ReactNode
}

/** What belongs together in one row of a list, with the packs of each medicine. */
export function MedicineList({ medicines, at, children }: MedicineListProps): ReactNode {
  const { t } = useTexts()
  return (
    <div className="together">
      {medicines.map((each, index) => {
        const isLast = index === medicines.length - 1
        return (
          // Two pharmacists can take two names for the same medicine, so the place is the key.
          // oxlint-disable-next-line react/no-array-index-key
          <LineName key={index} line={each}>
            <span className="soft">
              {t('packs.count', { packs: each.packs })}
              {isLast ? (
                <>
                  {' · '}
                  <When at={at} />
                </>
              ) : null}
            </span>
            {isLast ? children : null}
          </LineName>
        )
      })}
    </div>
  )
}
