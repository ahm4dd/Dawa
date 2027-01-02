import { useDocumentTitle } from '@mantine/hooks'
import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useEffectEvent } from 'react'

import { AlertStack, frontOf, useAlerts } from '@/components/alerts'
import { Lens } from '@/components/lens'
import { shownOf } from '@/components/line-name'
import { ShortNames } from '@/components/medicine-list'
import { MedicinePicture } from '@/components/medicine-picture'
import { Stays } from '@/components/stays'
import {
  isToAnswer,
  useBoard,
  useEnded,
  useProfile,
  useReservations,
} from '@/features/pharmacy/hooks/use-pharmacy'
import { useCurrentPharmacy } from '@/features/pharmacy/lib/current-pharmacy'
import { useNews } from '@/hooks/use-news'
import { useTexts } from '@/lib/i18n'

import { useTakesPart } from './participation'

import type { Alert } from '@/components/alerts'
import type { Asked } from '@/components/line-name'
import type { Texts } from '@/lib/i18n'
import type { ReactNode } from 'react'

/** What ended without the pharmacy. */
const ENDED_NEWS = {
  cancelled: 'news.cancelled',
  lapsed: 'news.lapsed',
  expired: 'news.expired',
} as const

type News = Pick<Alert, 'key' | 'medicines'>

const newsOf = (
  items:
    | readonly {
        readonly id: string
        readonly medicines: readonly (Asked & { readonly packs: number })[]
      }[]
    | undefined,
  t: Texts['t'],
): News[] | undefined =>
  items?.map(({ id, medicines }) => ({
    key: id,
    medicines: medicines.map((each) => ({ ...shownOf(each, t), packs: each.packs })),
  }))

export function PharmacyAlerts(): ReactNode {
  const { t } = useTexts()
  const { pathname } = useLocation()
  const { id, number } = useCurrentPharmacy()
  const { tell, ...stack } = useAlerts()
  const takesPart = useTakesPart(id)
  const toAnswer = useBoard(id).data?.filter((each) => takesPart && isToAnswer(each))
  const toSetAside = useReservations(id).data?.filter(({ state }) => state === 'pending')
  const ended = useEnded(id).data
  const reserved = `/pharmacy/${number}/reserved`

  const ring = (news: readonly News[]): void =>
    tell(
      news.map((each) => ({
        ...each,
        tune: 'reserved',
        title: t('news.reserved'),
        to: reserved,
        hasCard: true,
      })),
    )

  const questions = toAnswer?.map(({ id: key, lines }) => ({ id: key, medicines: lines }))
  useNews(newsOf(questions, t), (news) => {
    const to = `/pharmacy/${number}/requests`
    tell(
      news.map((each) => ({
        ...each,
        tune: 'request',
        title: t('news.request'),
        to,
        hasCard: true,
      })),
    )
  })
  useNews(newsOf(toSetAside, t), ring)
  // It takes the place of the notice that asked to set it aside.
  const tellOf = (state: keyof typeof ENDED_NEWS) => (news: readonly News[]) =>
    tell(
      news.map((each) => ({
        ...each,
        tune: 'problem',
        title: t(ENDED_NEWS[state]),
        to: reserved,
        hasCard: true,
      })),
    )
  const endedAs = (state: keyof typeof ENDED_NEWS): News[] | undefined =>
    newsOf(
      ended?.filter((each) => each.state === state),
      t,
    )
  useNews(endedAs('cancelled'), tellOf('cancelled'))
  useNews(endedAs('lapsed'), tellOf('lapsed'))
  useNews(endedAs('expired'), tellOf('expired'))

  const oldest = toSetAside?.at(-1)
  const isWaiting = oldest !== undefined
  // The bar does not repeat what the notice above it says. With several, it says how many.
  const isSaid = toSetAside?.length === 1 && frontOf(stack.shown)?.key === oldest?.id
  const waitingMedicines =
    oldest?.medicines.map(({ medicine, packs }) => ({ ...medicine, packs })) ?? []
  const [first] = waitingMedicines
  const againMinutes = useProfile(id).data?.ringAgainMinutes
  const ringAgain = useEffectEvent(() => ring(newsOf(toSetAside, t) ?? []))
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
        {oldest && !isSaid && !pathname.startsWith(reserved) ? (
          <Link to={reserved} className="glass running" data-ready="true">
            <Lens />
            {first ? <MedicinePicture medicine={first} size={38} /> : null}
            <span className="running__text">
              <strong>{t('staff.waitingToSetAside', { count: toSetAside?.length ?? 0 })}</strong>
              <ShortNames medicines={waitingMedicines} />
            </span>
          </Link>
        ) : null}
      </Stays>
    </>
  )
}
