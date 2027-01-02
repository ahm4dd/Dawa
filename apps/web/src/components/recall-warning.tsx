import { day } from '@/lib/format'
import { useTexts } from '@/lib/i18n'
import { isWhole, recallsToShow } from '@/lib/recalls'

import { Icon } from './icon'

import type { Medicine, RecallNotice } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

type Notice = Pick<RecallNotice, 'brand' | 'batch' | 'authority' | 'reference' | 'issuedOn'>

/** Which packs, and who says so. Each part keeps its own direction (NFR-LOC-02). */
export function RecallFacts({ recall }: { readonly recall: Notice }): ReactNode {
  const { t } = useTexts()
  const { brand, batch, authority, reference, issuedOn } = recall
  return (
    <span className="recall__facts">
      {brand === null ? null : (
        <span>
          {t('recall.brandIs')}: <bdi>{brand}</bdi>
        </span>
      )}
      {batch === null ? null : (
        <span>
          {t('recall.batchIs')}: <bdi>{batch}</bdi>
        </span>
      )}
      <small>
        <bdi>{authority}</bdi> · <bdi>{reference}</bdi> · <bdi>{day(issuedOn)}</bdi>
      </small>
    </span>
  )
}

interface RecallWarningProps {
  readonly medicine: Medicine | null | undefined
  /** What the reader should do if all packs are recalled, or only some. */
  readonly all?: MessageKey
  readonly some?: MessageKey
  /** Where several medicines stand together. */
  readonly isNamed?: boolean
}

/** At the medicine itself. Without other words: for staff, before they answer (DR-18, FR-ADM-042). */
export function RecallWarning({
  medicine,
  all = 'recall.doNotGive',
  some = 'recall.checkPacks',
  isNamed = false,
}: RecallWarningProps): ReactNode {
  const { t } = useTexts()
  const recalls = recallsToShow(medicine)
  const [first] = recalls
  if (!first) return null
  const isWholly = isWhole(first)
  return (
    <div className="notice recall" data-kind="problem">
      <Icon name="warning" />
      <div>
        {isNamed ? <bdi>{medicine?.name}</bdi> : null}
        <strong>{t(isWholly ? 'recall.allPacks' : 'recall.somePacks')}</strong>
        {recalls.map((recall) => (
          <RecallFacts key={recall.id} recall={recall} />
        ))}
        <span>{t(isWholly ? all : some)}</span>
      </div>
    </div>
  )
}
