import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Page } from '@/components/page'
import { PharmacyFacts } from '@/components/pharmacy-facts'
import { Settings } from '@/components/settings'
import { ParticipationNotice, useTakesPart } from '@/features/pharmacy/components/participation'
import { PauseSettings } from '@/features/pharmacy/components/pause'
import { useProfile } from '@/features/pharmacy/hooks/use-pharmacy'
import { useCurrentPharmacy, useMay } from '@/features/pharmacy/lib/current-pharmacy'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

export function PharmacySettingsPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const profile = useProfile(id)
  const takesPart = useTakesPart(id)
  const isManager = useMay('staff.manage')
  return (
    <Page title={t('pharmacy.name', { number })}>
      <ErrorNotice error={profile.error} />
      {profile.data ? (
        <>
          <ParticipationNotice pharmacyId={id} />
          {takesPart ? <PauseSettings pharmacyId={id} /> : null}
          <PharmacyFacts pharmacy={profile.data} />
        </>
      ) : null}
      {isManager ? (
        <div className="rows">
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
        </div>
      ) : null}
      <Settings steps={['how.staff1', 'how.staff2', 'how.staff3']} soundHint="sound.staff" />
    </Page>
  )
}
