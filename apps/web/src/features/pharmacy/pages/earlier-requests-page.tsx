import { Button, Loader } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'

import { ChoiceMenu } from '@/components/choice-menu'
import { ErrorNotice } from '@/components/error-notice'
import { Finder } from '@/components/finder'
import { Icon } from '@/components/icon'
import { Notice } from '@/components/notice'
import { Page } from '@/components/page'
import { EarlierRow } from '@/features/pharmacy/components/earlier-row'
import { useEarlierRequests } from '@/features/pharmacy/hooks/use-pharmacy'
import { useCurrentPharmacy } from '@/features/pharmacy/lib/current-pharmacy'
import { TYPING_MS } from '@/hooks/use-medicines'
import { useTexts } from '@/lib/i18n'

import type { OwnAnswer } from '@dawa/contracts'
import type { ReactNode } from 'react'

const ANSWERS = [
  { value: 'all', text: 'earlier.all' },
  { value: 'had', text: 'earlier.had' },
  { value: 'had-not', text: 'earlier.hadNot' },
  { value: 'none', text: 'earlier.noAnswer' },
] as const
/** The server takes no more. */
const LONGEST = 60

/** Closed requests of the last `P-71` days (FR-RSP-015). */
export function EarlierRequestsPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  // Only here: nobody else at the counter has to see what was searched before.
  const [text, setText] = useState('')
  const [answer, setAnswer] = useState<OwnAnswer | 'all'>('all')
  const [asked] = useDebouncedValue(text, TYPING_MS)
  const earlier = useEarlierRequests(id, { text: asked, answer })
  const [first] = earlier.data?.pages ?? []
  const requests = earlier.data?.pages.flatMap((page) => page.requests) ?? []
  const isOld = earlier.isPlaceholderData || asked !== text
  return (
    <Page title={t('earlier.title')} back={`/pharmacy/${number}/requests`} returns>
      <Finder
        label={t('earlier.search')}
        text={text}
        onType={(next) => {
          setText(next.slice(0, LONGEST))
          // The search floats, so somebody may type far down. The newest one found is at the top.
          scrollTo({ top: 0, behavior: 'instant' })
        }}
      />
      <div className="filter">
        <p className="soft">{first ? t('earlier.period', { days: first.days }) : null}</p>
        <ChoiceMenu<OwnAnswer | 'all'>
          label={t('earlier.answer')}
          value={answer}
          choices={ANSWERS.map(({ value, text: label }) => ({ value, label: t(label) }))}
          onChoose={setAnswer}
        />
      </div>
      <ErrorNotice error={earlier.error} />
      <div className="hint" role="status">
        {first?.areSimilar && requests.length > 0 ? (
          <Notice role="none">{t('find.similar')}</Notice>
        ) : null}
        {/* Without a number, because none is shown (FR-RSP-015). */}
        {requests.length > 0 && !isOld ? <span className="sr">{t('earlier.found')}</span> : null}
        {first && !isOld && requests.length === 0 ? (
          <div className="empty">
            <Icon name="find" size={44} />
            <p>{t('earlier.none')}</p>
            {/* They are deleted earlier than the requests. */}
            {first.typedDays < first.days ? (
              <p>{t('earlier.typed', { days: first.typedDays })}</p>
            ) : null}
          </div>
        ) : null}
      </div>
      {earlier.isPending ? <Loader aria-label={t('app.loading')} /> : null}
      {requests.length > 0 ? (
        <div className="rows" aria-busy={isOld}>
          {requests.map((request) => (
            <EarlierRow key={request.id} request={request} />
          ))}
        </div>
      ) : null}
      {earlier.hasNextPage && !isOld ? (
        <Button
          variant="default"
          size="lg"
          loading={earlier.isFetchingNextPage}
          onClick={() => void earlier.fetchNextPage()}
        >
          {t('history.more')}
        </Button>
      ) : null}
    </Page>
  )
}
