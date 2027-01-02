import { Loader } from '@mantine/core'
import { Navigate } from '@tanstack/react-router'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { HoursPart, OpeningState } from '@/components/opening'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { DateSheet } from '@/features/pharmacy/components/date-sheet'
import { WeekdaySheet } from '@/features/pharmacy/components/weekday-sheet'
import { useHours } from '@/features/pharmacy/hooks/use-hours'
import { useProfile } from '@/features/pharmacy/hooks/use-pharmacy'
import { useCurrentPharmacy, useMay } from '@/features/pharmacy/lib/current-pharmacy'
import { choiceOf, comingDays, WEEK } from '@/features/pharmacy/lib/hours'
import { useNow } from '@/hooks/use-now'
import { dateKey, day as written, weekdayOf } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { Hours, Weekday } from '@/features/pharmacy/lib/hours'
import type { ReactNode } from 'react'

/** Opening hours, holidays and night duty. Only for the owner; the server checks it again. */
export function HoursPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const profile = useProfile(id)
  const { data, error } = useHours(id)
  const today = dateKey(useNow())
  const [weekday, setWeekday] = useState<Weekday>()
  const [date, setDate] = useState<string>()
  const settings = `/pharmacy/${number}/settings`
  if (!useMay('pharmacy.edit')) return <Navigate to={settings} replace />
  return (
    <Page title={t('pharmacy.hours')} back={settings}>
      {profile.data ? (
        <p className="lead">
          <OpeningState openings={profile.data.openings} />
        </p>
      ) : null}
      <p className="soft lead">{t('schedule.lead')}</p>
      {data ? null : <ErrorNotice error={error} />}
      {data || error ? null : <Loader aria-label={t('app.loading')} />}
      {data ? (
        <>
          <Section title={t('schedule.week')}>
            <div className="rows">
              {WEEK.map((each) => (
                <button key={each} type="button" className="row" onClick={() => setWeekday(each)}>
                  <span className="row__label">{t(`day.${each}`)}</span>
                  <span className="week__hours">
                    <HoursText hours={data.week[each - 1] ?? []} />
                  </span>
                  <Icon name="next" size={20} />
                </button>
              ))}
            </div>
          </Section>
          <Section title={t('schedule.days')}>
            <div className="rows">
              {comingDays(data.days, today).map(({ day, hours, duty }) => (
                <button key={day} type="button" className="row" onClick={() => setDate(day)}>
                  <span className="row__label">
                    {t(`day.${weekdayOf(new Date(day))}`)}
                    <small>
                      <bdi>{written(day)}</bdi>
                    </small>
                  </span>
                  <span className="week__hours">
                    <HoursText hours={hours} />
                    {duty.length > 0 ? (
                      <>
                        <span className="soft">{t('schedule.duty')}</span>
                        <HoursText hours={duty} />
                      </>
                    ) : null}
                  </span>
                  <Icon name="next" size={20} />
                </button>
              ))}
              <button type="button" className="row" onClick={() => setDate('')}>
                <Icon name="plus" size={20} />
                <span className="row__label">{t('schedule.addDate')}</span>
              </button>
            </div>
          </Section>
          <WeekdaySheet
            pharmacyId={id}
            schedule={data}
            weekday={weekday}
            onClose={() => setWeekday(undefined)}
          />
          <DateSheet
            pharmacyId={id}
            schedule={data}
            date={date}
            onClose={() => setDate(undefined)}
          />
        </>
      ) : null}
    </Page>
  )
}

function HoursText({ hours }: { readonly hours: Hours }): ReactNode {
  const { t } = useTexts()
  if (hours === null || choiceOf(hours) !== 'times') {
    return <span>{t(`schedule.${choiceOf(hours)}`)}</span>
  }
  return hours.map(({ opensAt, closesAt }) => (
    <span key={opensAt}>
      <HoursPart from={opensAt} until={closesAt} />
    </span>
  ))
}
