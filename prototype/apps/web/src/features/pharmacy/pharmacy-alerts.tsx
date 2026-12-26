import { useDocumentTitle } from '@mantine/hooks'
import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useEffectEvent } from 'react'

import { AlertStack, useAlerts } from '@/components/alerts'
import { Lens } from '@/components/lens'
import { MedicinePicture } from '@/components/medicine-picture'
import { useTexts } from '@/lib/i18n'
import { useNews } from '@/lib/use-news'

import { useCurrentPharmacy } from './current-pharmacy'
import { isToAnswer, useBoard, useEnded, useReservations } from './use-pharmacy'

import type { Alert } from '@/components/alerts'
import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** P-67: a reservation rings again until somebody sets it aside or refuses it (FR-NOT-016). */
const AGAIN_MS = 2 * 60_000

type News = Pick<Alert, 'kind' | 'medicine'> & { readonly key: string }

const newsOf = (
  kind: string,
  items: readonly { readonly id: string; readonly medicine: Medicine }[] | undefined,
): News[] | undefined =>
  items?.map(({ id, medicine }) => ({ key: `${kind} ${id}`, kind, medicine }))

export function PharmacyAlerts(): ReactNode {
  const { t } = useTexts()
  const { pathname } = useLocation()
  const { id, number } = useCurrentPharmacy()
  const { shown, tell, close } = useAlerts()
  const toAnswer = useBoard(id).data?.filter(isToAnswer)
  const toSetAside = useReservations(id).data?.filter(({ state }) => state === 'pending')
  const cancelled = useEnded(id).data?.filter(({ state }) => state === 'cancelled')
  const reserved = `/pharmacy/${number}/reserved`

  const ring = (medicine: Medicine): void =>
    tell({ kind: 'reserved', tune: 'reserved', title: t('news.reserved'), medicine, to: reserved })

  useNews(newsOf('request', toAnswer), ([news]) => {
    if (!news) return
    const to = `/pharmacy/${number}/requests`
    tell({ ...news, tune: 'request', title: t('news.request'), to })
  })
  useNews(newsOf('reserved', toSetAside), ([news]) => {
    if (news) ring(news.medicine)
  })
  useNews(newsOf('cancelled', cancelled), ([news]) => {
    if (news) tell({ ...news, tune: 'problem', title: t('news.cancelled'), to: reserved })
  })

  const oldest = toSetAside?.at(-1)
  const isWaiting = oldest !== undefined
  const ringAgain = useEffectEvent(() => {
    if (oldest) ring(oldest.medicine)
  })
  useEffect(() => {
    if (!isWaiting) return
    const timer = setInterval(ringAgain, AGAIN_MS)
    return () => clearInterval(timer)
  }, [isWaiting])

  // Also seen while another tab is open.
  const waiting = (toAnswer?.length ?? 0) + (toSetAside?.length ?? 0)
  useDocumentTitle(waiting > 0 ? `(${waiting}) ${t('app.name')}` : t('app.name'))

  return (
    <>
      <AlertStack shown={shown} close={close} />
      {oldest && !pathname.startsWith(reserved) ? (
        <Link to={reserved} className="glass running" data-ready="true">
          <Lens />
          <MedicinePicture medicine={oldest.medicine} size={38} />
          <span className="running__text">
            <strong>{t('staff.waitingToSetAside', { count: toSetAside?.length ?? 0 })}</strong>
            <bdi>{oldest.medicine.name}</bdi>
          </span>
        </Link>
      ) : null}
    </>
  )
}
