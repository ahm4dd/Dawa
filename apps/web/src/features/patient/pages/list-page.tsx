import { Button } from '@mantine/core'
import { Link, Navigate, useLocation, useNavigate } from '@tanstack/react-router'

import { Icon } from '@/components/icon'
import { LineName, nameOf } from '@/components/line-name'
import { Notice } from '@/components/notice'
import { Page } from '@/components/page'
import { Quantity } from '@/components/quantity'
import { Stepper } from '@/components/stepper'
import { AskError } from '@/features/patient/components/ask-error'
import { BEFORE_ASKING, BeforeAsking } from '@/features/patient/components/before-asking'
import { useAsk } from '@/features/patient/hooks/use-patient'
import { useFinding } from '@/features/patient/lib/finding'
import { keyOf, questionOf, useWanted, withWanted, without } from '@/features/patient/lib/wanted'
import { useMedicines } from '@/hooks/use-medicines'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** How many medicines of an earlier request are not in the list (FR-REQ-015). */
    leftOut?: number
  }
}

/** Several medicines for one question (FR-REQ-001). A pharmacy sees all of them together. */
export function ListPage(): ReactNode {
  const { t } = useTexts()
  const { list, setList } = useWanted()
  const { change } = useFinding()
  // Whoever comes from an earlier request can be here before the limits are.
  const { data: limits, error: noLimits } = useMedicines('', 'all')
  const ask = useAsk()
  const navigate = useNavigate()
  const leftOut = useLocation({ select: ({ state }) => state.leftOut ?? 0 })
  // After the question the list is empty too, and then the page of the request opens.
  if (list.length === 0) return ask.isSuccess ? null : <Navigate to="/patient/find" replace />
  // The limit may become lower while somebody counts.
  const lines = list.map((each) => ({
    ...each,
    packs: Math.min(each.packs, limits?.mostPacks ?? each.packs),
  }))
  return (
    <Page title={t('list.title')} back="/patient/find">
      <p className="soft lead">{t('list.how')}</p>
      {leftOut > 0 ? <Notice>{t('list.leftOut', { count: leftOut })}</Notice> : null}
      <div className="rows">
        {lines.map((line) => {
          const name = nameOf(line, t)
          return (
            <article key={keyOf(line)} className="row row--tall enter">
              <LineName line={line} size={52} />
              <div className="wanted">
                <span role="status">
                  <Quantity packs={line.packs} size={34} />
                </span>
                <Stepper
                  packs={line.packs}
                  most={limits?.mostPacks ?? line.packs}
                  of={name}
                  onChange={(next) => setList(withWanted(list, { ...line, packs: next }))}
                />
                <button
                  type="button"
                  className="round round--plain"
                  aria-label={`${t('list.remove')}: ${name}`}
                  onClick={() => setList(without(list, line))}
                >
                  <Icon name="close" size={20} />
                </button>
              </div>
            </article>
          )
        })}
      </div>
      <BeforeAsking />
      <AskError error={ask.error ?? (limits ? null : noLimits)} />
      <Button
        size="xl"
        fullWidth
        loading={ask.isPending}
        aria-describedby={BEFORE_ASKING}
        disabled={!limits || list.length > limits.mostLines}
        onClick={() =>
          ask.mutate(questionOf(lines), {
            onSuccess: ({ id }) => {
              change({ text: '', form: 'all' })
              void navigate({ to: '/patient/activity/$requestId', params: { requestId: id } })
              setList([])
            },
          })
        }
      >
        {t('patient.ask')}
      </Button>
      {!limits || list.length < limits.mostLines ? (
        <Link to="/patient/find" className="quiet-link" onClick={() => change({ text: '' })}>
          {t('list.another')}
        </Link>
      ) : (
        <Notice>{t('list.full', { most: limits.mostLines })}</Notice>
      )}
    </Page>
  )
}
