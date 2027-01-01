import { Button, Loader, SegmentedControl } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Page } from '@/components/page'
import { Entry } from '@/features/patient/components/entry'
import { Finder } from '@/features/patient/components/finder'
import { useAllActivity } from '@/features/patient/hooks/use-patient'
import { EARLIER_KINDS, searched } from '@/features/patient/lib/earlier'
import { useFinding } from '@/features/patient/lib/finding'
import { isNow } from '@/features/patient/lib/request-state'
import { useTexts } from '@/lib/i18n'

import type { EarlierSearch } from '@/features/patient/lib/earlier'
import type { ReactNode } from 'react'

/** More rows than anybody reads at once would only make an old phone slow. */
const ROWS_AT_ONCE = 50

/** Everything of the last `P-18a` days that is over, with a search (FR-ACC-020). */
export function EarlierPage(): ReactNode {
  const { t } = useTexts()
  const { earlier: search, change } = useFinding()
  const { all, error, isComplete, tryAgain } = useAllActivity({ isWanted: true })
  const [rows, setRows] = useState(ROWS_AT_ONCE)
  const found = searched(
    all.filter((each) => !isNow(each)),
    search,
    (number) => t('pharmacy.name', { number }),
  )
  const look = (next: Partial<EarlierSearch>) => {
    change({ earlier: { ...search, ...next } })
    setRows(ROWS_AT_ONCE)
    // The search floats, so somebody may type far down. The newest one found is at the top.
    scrollTo({ top: 0, behavior: 'instant' })
  }
  return (
    <Page title={t('history.title')} back="/patient/activity" returns>
      <Finder label={t('history.search')} text={search.text} onType={(text) => look({ text })} />
      <SegmentedControl
        fullWidth
        radius="xl"
        aria-label={t('history.kind')}
        classNames={{ root: 'segments', indicator: 'segments__drop', label: 'segments__label' }}
        transitionDuration={420}
        transitionTimingFunction="var(--spring)"
        value={search.kind}
        onChange={(value) => look({ kind: value as EarlierSearch['kind'] })}
        data={EARLIER_KINDS.map((value) => ({ value, label: t(`history.${value}`) }))}
      />
      {/* Above the list, because it says that some are missing below. */}
      {error ? (
        <>
          <ErrorNotice error={error} />
          <Button variant="default" size="lg" onClick={() => void tryAgain()}>
            {t('history.again')}
          </Button>
        </>
      ) : (
        <p className="soft" role="status">
          {isComplete ? t('history.count', { count: found.length }) : t('history.loading')}
        </p>
      )}
      {found.length > 0 ? (
        <div className="rows">
          {found.slice(0, rows).map((each) => (
            <Entry key={each.request.id} activity={each} isInAll />
          ))}
        </div>
      ) : null}
      {found.length > rows ? (
        <Button variant="default" size="lg" onClick={() => setRows(rows + ROWS_AT_ONCE)}>
          {t('history.more')}
        </Button>
      ) : null}
      {/* Only when nothing is missing: the one that somebody looks for may still be on its way. */}
      {isComplete && found.length === 0 ? (
        <div className="empty">
          <Icon name="find" size={44} />
          <p>{t('history.none')}</p>
        </div>
      ) : null}
      {isComplete || error ? null : <Loader aria-label={t('app.loading')} />}
    </Page>
  )
}
