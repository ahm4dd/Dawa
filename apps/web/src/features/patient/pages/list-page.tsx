import { Button } from '@mantine/core'
import { Link, Navigate, useNavigate } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { MedicineName } from '@/components/medicine-name'
import { Notice } from '@/components/notice'
import { Page } from '@/components/page'
import { Quantity } from '@/components/quantity'
import { Stepper } from '@/components/stepper'
import { useAsk, useLimits } from '@/features/patient/hooks/use-patient'
import { useFinding } from '@/features/patient/lib/finding'
import { useWanted, withWanted } from '@/features/patient/lib/wanted'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** Several medicines for one question (FR-REQ-001). A pharmacy sees all of them together. */
export function ListPage(): ReactNode {
  const { t } = useTexts()
  const { list, setList } = useWanted()
  const { change } = useFinding()
  const { mostPacks, mostLines } = useLimits()
  const ask = useAsk()
  const navigate = useNavigate()
  // After the question the list is empty too, and then the page of the request opens.
  if (list.length === 0) return ask.isSuccess ? null : <Navigate to="/patient/find" replace />
  // The limit may become lower while somebody counts.
  const lines = list.map(({ medicine, packs }) => ({ medicine, packs: Math.min(packs, mostPacks) }))
  return (
    <Page title={t('list.title')} back="/patient/find">
      <p className="soft lead">{t('list.how')}</p>
      <div className="rows">
        {lines.map(({ medicine, packs }) => {
          const name = [medicine.name, medicine.strength].filter(Boolean).join(' ')
          return (
            <article key={medicine.id} className="row row--tall enter">
              <MedicineName medicine={medicine} size={52} />
              <div className="wanted">
                <span role="status">
                  <Quantity packs={packs} size={34} />
                </span>
                <Stepper
                  packs={packs}
                  most={mostPacks}
                  of={name}
                  onChange={(next) => setList(withWanted(list, { medicine, packs: next }))}
                />
                <button
                  type="button"
                  className="round round--plain"
                  aria-label={`${t('list.remove')}: ${name}`}
                  onClick={() => setList(list.filter((each) => each.medicine.id !== medicine.id))}
                >
                  <Icon name="close" size={20} />
                </button>
              </div>
            </article>
          )
        })}
      </div>
      <ErrorNotice error={ask.error} />
      <Button
        size="xl"
        fullWidth
        loading={ask.isPending}
        disabled={list.length > mostLines}
        onClick={() =>
          ask.mutate(
            { lines: lines.map(({ medicine, packs }) => ({ medicineId: medicine.id, packs })) },
            {
              onSuccess: ({ id }) => {
                change({ text: '', form: 'all' })
                void navigate({ to: '/patient/activity/$requestId', params: { requestId: id } })
                setList([])
              },
            },
          )
        }
      >
        {t('patient.ask')}
      </Button>
      {list.length < mostLines ? (
        <Link to="/patient/find" className="quiet-link" onClick={() => change({ text: '' })}>
          {t('list.another')}
        </Link>
      ) : (
        <Notice>{t('list.full', { most: mostLines })}</Notice>
      )}
    </Page>
  )
}
