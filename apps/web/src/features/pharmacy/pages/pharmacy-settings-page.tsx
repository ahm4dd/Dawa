import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Page } from '@/components/page'
import { PharmacyFacts } from '@/components/pharmacy-facts'
import { Settings } from '@/components/settings'
import { ParticipationNotice, useTakesPart } from '@/features/pharmacy/components/participation'
import { PauseSettings } from '@/features/pharmacy/components/pause'
import { useOwnName, useProfile } from '@/features/pharmacy/hooks/use-pharmacy'
import { useSeesNumbers } from '@/features/pharmacy/hooks/use-sees-numbers'
import { useCurrentPharmacy, useMay } from '@/features/pharmacy/lib/current-pharmacy'
import { useTexts } from '@/lib/i18n'
import { usePerson } from '@/lib/session'

import type { ReactNode } from 'react'

export function PharmacySettingsPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const name = useOwnName()
  const profile = useProfile(id)
  const takesPart = useTakesPart(id)
  const isManager = useMay('staff.manage')
  const isOwner = useMay('pharmacy.edit')
  const seesNumbers = useSeesNumbers(id)
  const getsAlerts = usePerson().may.includes('alerts.manage')
  return (
    <Page title={name || t('staff.pharmacy')}>
      {/* An alert on a phone knows only the number. */}
      <p className="soft lead">{t('pharmacy.name', { number })}</p>
      <ErrorNotice error={profile.error} />
      {profile.data ? (
        <>
          <ParticipationNotice pharmacyId={id} />
          {takesPart ? <PauseSettings pharmacyId={id} /> : null}
          <PharmacyFacts pharmacy={profile.data} />
        </>
      ) : null}
      <div className="rows">
        {isOwner ? (
          <Link
            to="/pharmacy/$number/settings/hours"
            params={{ number: String(number) }}
            className="row"
          >
            <span className="row__label">
              {t('pharmacy.hours')}
              <small>{t('schedule.hint')}</small>
            </span>
            <Icon name="next" size={20} />
          </Link>
        ) : null}
        {isOwner ? (
          <Link
            to="/pharmacy/$number/settings/details"
            params={{ number: String(number) }}
            className="row"
          >
            <span className="row__label">
              {t('details.title')}
              <small>{t('details.hint')}</small>
            </span>
            <Icon name="next" size={20} />
          </Link>
        ) : null}
        {getsAlerts ? (
          <Link
            to="/pharmacy/$number/settings/alerts"
            params={{ number: String(number) }}
            className="row"
          >
            <span className="row__label">
              {t('push.title')}
              <small>{t('push.hint')}</small>
            </span>
            <Icon name="next" size={20} />
          </Link>
        ) : null}
        {seesNumbers ? (
          <Link
            to="/pharmacy/$number/settings/numbers"
            params={{ number: String(number) }}
            className="row"
          >
            <span className="row__label">
              {t('numbers.title')}
              <small>{t('numbers.hint')}</small>
            </span>
            <Icon name="next" size={20} />
          </Link>
        ) : null}
        {isManager ? (
          <Link
            to="/pharmacy/$number/settings/staff"
            params={{ number: String(number) }}
            className="row"
          >
            <span className="row__label">
              {t('team.title')}
              <small>{t('team.hint')}</small>
            </span>
            <Icon name="next" size={20} />
          </Link>
        ) : null}
      </div>
      <Settings steps={['how.staff1', 'how.staff2', 'how.staff3']} soundHint="sound.staff" />
    </Page>
  )
}
