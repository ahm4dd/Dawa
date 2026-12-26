import { useDocumentTitle } from '@mantine/hooks'
import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useEffectEvent } from 'react'

import { AlertStack, useAlerts } from '@/components/alerts'
import { Lens } from '@/components/lens'
import { MedicinePicture } from '@/components/medicine-picture'
import { Stays } from '@/components/stays'
import { useTexts } from '@/lib/i18n'
import { useNews } from '@/lib/use-news'

import { useCurrentPharmacy } from './current-pharmacy'
import { useTakesPart } from './participation'
import { isToAnswer, useBoard, useEnded, useProfile, useReservations } from './use-pharmacy'

import type { Alert } from '@/components/alerts'
import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

type News = Pick<Alert, 'medicine'> & { readonly key: string }

const newsOf = (
  items: readonly { readonly id: string; readonly medicine: Medicine }[] | undefined,
): News[] | undefined => items?.map(({ id, medicine }) => ({ key: id, medicine }))

export function PharmacyAlerts(): ReactNode {
  const { t } = useTexts()
  const { pathname } = useLocation()
  const { id, number } = useCurrentPharmacy()
  const { tell, ...stack } = useAlerts()
  const takesPart = useTakesPart(id)
  const toAnswer = useBoard(id).data?.filter((each) => takesPart && isToAnswer(each))
  const toSetAside = useReservations(id).data?.filter(({ state }) => state === 'pending')
  const cancelled = useEnded(id).data?.filter(({ state }) => state === 'cancelled')
  const reserved = `/pharmacy/${number}/reserved`

  const ring = (news: readonly News[]): void =>
    tell(
      news.map((each) => ({
        ...each,
        tune: 'reserved',
        title: t('news.reserved'),
        to: reserved,
      })),
    )

  useNews(newsOf(toAnswer), (news) => {
    const to = `/pharmacy/${number}/requests`
    tell(news.map((each) => ({ ...each, tune: 'request', title: t('news.request'), to })))
  })
  useNews(newsOf(toSetAside), ring)
  // It takes the place of the notice that asked to set it aside.
  useNews(newsOf(cancelled), (news) =>
    tell(
      news.map((each) => ({ ...each, tune: 'problem', title: t('news.cancelled'), to: reserved })),
    ),
  )

  const oldest = toSetAside?.at(-1)
  const isWaiting = oldest !== undefined
  const againMinutes = useProfile(id).data?.ringAgainMinutes
  const ringAgain = useEffectEvent(() => ring(newsOf(toSetAside) ?? []))
  // It rings until somebody sets it aside or refuses it (FR-NOT-016).
  useEffect(() => {
    if (!isWaiting || againMinutes === undefined) return
    const timer = setInterval(ringAgain, againMinutes * 60_000)
    return () => clearInterval(timer)
  }, [isWaiting, againMinutes])

  // Also seen while another tab is open.
  const waiting = (toAnswer?.length ?? 0) + (toSetAside?.length ?? 0)
  useDocumentTitle(waiting > 0 ? `(${waiting}) ${t('app.name')}` : t('app.name'))

  return (
    <>
      <AlertStack {...stack} />
      <Stays>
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
      </Stays>
    </>
  )
}
