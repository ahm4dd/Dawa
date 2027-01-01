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
  /** What the reader should do, if only some packs are recalled. */
  readonly some?: MessageKey
}

/** For staff, at the medicine itself and before they answer (DR-18, FR-ADM-042). */
export function RecallWarning({
  medicine,
  some = 'recall.checkPacks',
}: RecallWarningProps): ReactNode {
  const { t } = useTexts()
  const recalls = recallsToShow(medicine)
  const [first] = recalls
  if (!first) return null
  const isAll = isWhole(first)
  return (
    <div className="notice recall" data-kind="problem">
      <Icon name="warning" />
      <div>
        <strong>{t(isAll ? 'recall.allPacks' : 'recall.somePacks')}</strong>
        {recalls.map((recall) => (
          <RecallFacts
            key={[recall.brand, recall.batch, recall.reference].join(' ')}
            recall={recall}
          />
        ))}
        <span>{t(isAll ? 'recall.doNotGive' : some)}</span>
      </div>
    </div>
  )
}
