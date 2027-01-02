import { Button, Loader } from '@mantine/core'
import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Notice } from '@/components/notice'
import { NumberRow } from '@/components/numbers/number-row'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import {
  useAlertOverview,
  useLookAgain,
  useRequestOverview,
} from '@/features/admin/hooks/use-overview'
import { useTypedNames } from '@/features/admin/hooks/use-typed-names'
import { toDoAt } from '@/features/admin/lib/standing'
import { useNow } from '@/hooks/use-now'
import { useAllPharmacies } from '@/hooks/use-people'
import { dateKey, dayAndTime, time } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/**
 * The first page of an administrator: what needs somebody, and whether the service works
 * (FR-ADM-008). Each part loads by itself, so that one that fails does not hide the others.
 */
export function OverviewPage(): ReactNode {
  const { t } = useTexts()
  return (
    <Page title={t('overview.title')}>
      <AsOf />
      <ToDo />
      <Requests />
      <Alerts />
      <div className="rows">
        <Link to="/admin/people" className="row">
          <span className="row__label">
            {t('admin.people')}
            <small>{t('overview.people')}</small>
          </span>
          <Icon name="next" size={20} />
        </Link>
      </div>
    </Page>
  )
}

/** Numbers that stand still look like a service that stands still. So the page says how old they are. */
function AsOf(): ReactNode {
  const { t } = useTexts()
  const { isLooking, lookAgain } = useLookAgain()
  const shown = [useRequestOverview(), useAlertOverview(), useAllPharmacies(), useTypedNames()]
  const loaded = shown.filter(({ data }) => data !== undefined)
  const oldest = new Date(Math.min(...loaded.map(({ dataUpdatedAt }) => dataUpdatedAt)))
  const today = dateKey(useNow())
  return (
    <>
      {loaded.length > 0 ? (
        <p className="soft lead">
          {t('overview.asOf', {
            time: (dateKey(oldest) === today ? time : dayAndTime)(oldest.toISOString()),
          })}
        </p>
      ) : null}
      <Button variant="default" loading={isLooking} onClick={() => void lookAgain()}>
        {t('overview.again')}
      </Button>
    </>
  )
}

function ToDo(): ReactNode {
  const { t } = useTexts()
  const pharmacies = useAllPharmacies()
  const names = useTypedNames()
  // Its error stands at the alerts.
  const alerts = useAlertOverview()
  const toDo = [
    ...toDoAt(pharmacies.data ?? []).map((each) => ({ ...each, to: '/admin/pharmacies' })),
    {
      label: 'overview.unreached',
      count: alerts.data?.unreachedPharmacies.length ?? 0,
      to: '/admin/pharmacies',
    },
    { label: 'overview.names', count: names.data?.length ?? 0, to: '/admin/medicines' },
  ] as const
  const waiting = toDo.filter(({ count }) => count > 0)
  const hasAll = [pharmacies, names, alerts].every(({ data }) => data !== undefined)
  const error = pharmacies.error ?? names.error
  return (
    <Section title={t('overview.toDo')}>
      <ErrorNotice error={error} />
      {hasAll || error || alerts.error ? null : <Loader aria-label={t('app.loading')} />}
      {hasAll && !error && !alerts.error && waiting.length === 0 ? (
        <p className="soft">{t('overview.nothing')}</p>
      ) : null}
      {waiting.length > 0 ? (
        <div className="rows">
          {waiting.map(({ label, count, to }) => (
            <Link key={label} to={to} className="row">
              <span className="row__label">{t(label, { count })}</span>
              <Icon name="next" size={20} />
            </Link>
          ))}
        </div>
      ) : null}
    </Section>
  )
}

function Requests(): ReactNode {
  const { t } = useTexts()
  const { data, error } = useRequestOverview()
  return (
    <Section title={t('overview.requests')}>
      <ErrorNotice error={error} />
      {data || error ? null : <Loader aria-label={t('app.loading')} />}
      {data ? (
        <dl className="rows numbers">
          <NumberRow label={t('overview.open')} value={String(data.open)} />
          <NumberRow label={t('overview.unanswered')} value={String(data.unanswered)} />
          <NumberRow label={t('overview.asked')} value={String(data.askedLastHour)} />
        </dl>
      ) : null}
    </Section>
  )
}

function Alerts(): ReactNode {
  const { t } = useTexts()
  const { data, error } = useAlertOverview()
  return (
    <Section title={t('overview.alerts')}>
      <ErrorNotice error={error} />
      {data || error ? null : <Loader aria-label={t('app.loading')} />}
      {data?.isOn === false ? <Notice kind="problem">{t('overview.off')}</Notice> : null}
      {data ? (
        <dl className="rows numbers">
          <NumberRow label={t('overview.arrived')} value={String(data.arrived)} />
          <NumberRow label={t('overview.failed')} value={String(data.failed)} />
          <NumberRow label={t('overview.silent')} value={String(data.silent)} />
          <NumberRow label={t('overview.broken')} value={String(data.brokenDevices)} />
        </dl>
      ) : null}
    </Section>
  )
}
