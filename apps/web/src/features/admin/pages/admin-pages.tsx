import { Link, Navigate, useParams } from '@tanstack/react-router'
import { useState } from 'react'

import { ConfirmSheet } from '@/components/confirm-sheet'
import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Page } from '@/components/page'
import { Invite } from '@/components/people/invite-sheet'
import { IssuedCode } from '@/components/people/issued-code'
import { OpenInvitations } from '@/components/people/open-invitations'
import { TeamSection } from '@/components/people/team'
import { Section } from '@/components/section'
import { Settings } from '@/components/settings'
import { Registration } from '@/features/admin/components/registration'
import { useAlertOverview } from '@/features/admin/hooks/use-overview'
import { inGroups, STANDINGS, withoutLeft } from '@/features/admin/lib/standing'
import { useLast } from '@/hooks/use-last'
import {
  useAdministrators,
  useAllPharmacies,
  useInvitations,
  useNewDevice,
} from '@/hooks/use-people'
import { day } from '@/lib/format'
import { useTexts } from '@/lib/i18n'
import { nameOfPharmacy } from '@/lib/pharmacy-name'
import { usePerson } from '@/lib/session'

import type { Administrator, IssuedInvitation, RegisteredPharmacy } from '@dawa/contracts'
import type { ReactNode } from 'react'

export function PeoplePage(): ReactNode {
  const { t } = useTexts()
  const invitations = useInvitations()
  const pharmacies = useAllPharmacies()
  return (
    <Page title={t('admin.people')} back="/admin/overview">
      <ErrorNotice error={invitations.error ?? pharmacies.error} />
      <Invite
        pharmacies={withoutLeft(pharmacies.data ?? [])}
        roles={['owner', 'pharmacist', 'assistant']}
      />
      {invitations.data ? <OpenInvitations invitations={invitations.data} /> : null}
    </Page>
  )
}

export function PharmaciesPage(): ReactNode {
  const { t } = useTexts()
  const pharmacies = useAllPharmacies()
  const { waiting, checked } = inGroups(pharmacies.data ?? [])
  return (
    <Page title={t('admin.pharmacies')}>
      <ErrorNotice error={pharmacies.error} />
      <div className="rows">
        <Link to="/admin/pharmacies/new" className="row">
          <span className="row__label">
            {t('register.title')}
            <small>{t('register.hint')}</small>
          </span>
          <Icon name="next" size={20} />
        </Link>
      </div>
      {waiting.length > 0 ? (
        <>
          <Section title={t('admin.waiting')}>
            <PharmacyRows pharmacies={waiting} />
          </Section>
          <Section title={t('admin.checked')}>
            <PharmacyRows pharmacies={checked} />
          </Section>
        </>
      ) : (
        <PharmacyRows pharmacies={checked} />
      )}
    </Page>
  )
}

interface PharmacyRowsProps {
  readonly pharmacies: readonly RegisteredPharmacy[]
}

/** Under the name stands only what needs somebody, or why it gets no requests. */
function PharmacyRows({ pharmacies }: PharmacyRowsProps): ReactNode {
  const { t } = useTexts()
  const unreached = useAlertOverview().data?.unreachedPharmacies ?? []
  return (
    <div className="rows">
      {pharmacies.map(({ id, number, name, participation, licenceEndsOn, hasHours }) => (
        <Link
          key={id}
          className="row"
          to="/admin/pharmacies/$number"
          params={{ number: String(number) }}
        >
          <span className="row__label">
            {nameOfPharmacy({ name })}
            {participation === 'active' || participation === 'waiting' ? null : (
              <small>{t(STANDINGS[participation])}</small>
            )}
            {licenceEndsOn ? (
              <small>{t('admin.licenceEnds', { date: day(licenceEndsOn) })}</small>
            ) : null}
            {participation === 'active' && !hasHours ? <small>{t('admin.noHours')}</small> : null}
            {unreached.includes(number) ? <small>{t('admin.unreached')}</small> : null}
          </span>
          <Icon name="next" size={20} />
        </Link>
      ))}
    </div>
  )
}

export function PharmacyStaffPage(): ReactNode {
  const { t } = useTexts()
  const { number } = useParams({ from: '/admin/pharmacies/$number' })
  const pharmacies = useAllPharmacies()
  const found = pharmacies.data?.find((each) => String(each.number) === number)
  if (pharmacies.data && !found) return <Navigate to="/admin/pharmacies" replace />
  return (
    <Page
      title={found ? nameOfPharmacy(found) : t('pharmacy.name', { number })}
      back="/admin/pharmacies"
    >
      <ErrorNotice error={pharmacies.error} />
      <div className="rows">
        <Link to="/admin/pharmacies/$number/numbers" params={{ number }} className="row">
          <span className="row__label">
            {t('numbers.row')}
            <small>{t('numbers.rowHint')}</small>
          </span>
          <Icon name="next" size={20} />
        </Link>
      </div>
      {found ? (
        <>
          {found.participation === 'waiting' ? null : <TeamSection pharmacy={found} />}
          <Registration pharmacyId={found.id} />
          {found.participation === 'waiting' ? <TeamSection pharmacy={found} /> : null}
        </>
      ) : null}
    </Page>
  )
}

export function AdminSettingsPage(): ReactNode {
  const { t } = useTexts()
  return (
    <Page title={t('settings.title')}>
      <div className="rows">
        <Link to="/admin/settings/limits" className="row">
          <span className="row__label">
            {t('limits.title')}
            <small>{t('limits.hint')}</small>
          </span>
          <Icon name="next" size={20} />
        </Link>
      </div>
      <Administrators />
      <Settings />
    </Page>
  )
}

/** One administrator helps another who has lost a device (FR-ACC-019). */
function Administrators(): ReactNode {
  const { t } = useTexts()
  const { id: ownId } = usePerson()
  const list = useAdministrators()
  const [asked, setAsked] = useState<Administrator>()
  const [issued, setIssued] = useState<IssuedInvitation>()
  const shown = useLast(asked)
  const device = useNewDevice(shown?.accountId ?? '')
  return (
    <Section title={t('admin.administrators')}>
      <ErrorNotice error={list.error} />
      <ul className="rows">
        {list.data?.map((administrator) => {
          const { accountId, name } = administrator
          return accountId === ownId ? (
            <li key={accountId} className="row">
              <span className="row__label">
                <bdi>{name}</bdi>
                <small>{t('team.you')}</small>
              </span>
            </li>
          ) : (
            <li key={accountId}>
              <button
                type="button"
                className="row"
                onClick={() => {
                  device.reset()
                  setAsked(administrator)
                }}
              >
                <span className="row__label">
                  <bdi>{name}</bdi>
                  <small>{t('team.newDevice')}</small>
                </span>
                <Icon name="next" size={20} />
              </button>
            </li>
          )
        })}
      </ul>
      <ConfirmSheet
        title={t('team.newDevice')}
        text={t('team.newDeviceText', { name: shown?.name ?? '' })}
        yes={t('team.newDevice')}
        opened={asked !== undefined}
        busy={device.isPending}
        error={device.error}
        onYes={() =>
          device.mutate(undefined, {
            onSuccess: (invitation) => {
              setAsked(undefined)
              setIssued(invitation)
            },
          })
        }
        onClose={() => setAsked(undefined)}
      />
      <IssuedCode invitation={issued} onClose={() => setIssued(undefined)} />
    </Section>
  )
}
