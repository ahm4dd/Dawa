import { useState } from 'react'

import { ConfirmSheet } from '@/components/confirm-sheet'
import { Icon } from '@/components/icon'
import { Section } from '@/components/section'
import { useWithdraw } from '@/hooks/use-people'
import { dayAndTime } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { OpenInvitation } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface OpenInvitationsProps {
  readonly invitations: readonly OpenInvitation[]
  /** Set for the staff page of one pharmacy. */
  readonly pharmacyId?: string
}

export function OpenInvitations({ invitations, pharmacyId }: OpenInvitationsProps): ReactNode {
  const { t } = useTexts()
  const withdraw = useWithdraw(pharmacyId)
  const [asked, setAsked] = useState<OpenInvitation>()
  const titleOf = ({ kind, name }: OpenInvitation): string => name ?? t(`account.kind.${kind}`)
  const aboutOf = ({ kind, role, newDevice, pharmacyNumber, expiresAt }: OpenInvitation): string =>
    [
      newDevice && t('invite.newDevice'),
      role && t(`account.role.${role}`),
      kind === 'admin' && !newDevice && t('account.kind.admin'),
      !pharmacyId && pharmacyNumber && t('pharmacy.name', { number: pharmacyNumber }),
      t('invite.until', { date: dayAndTime(expiresAt) }),
    ]
      .filter(Boolean)
      .join(' · ')
  return (
    <Section title={t('invite.open')}>
      {invitations.length === 0 ? <p className="soft">{t('invite.none')}</p> : null}
      <ul className="rows">
        {invitations.map((invitation) => (
          <li key={invitation.id} className="row">
            <span className="row__label">
              <bdi>{titleOf(invitation)}</bdi>
              <small>{aboutOf(invitation)}</small>
            </span>
            <button
              type="button"
              className="round round--plain"
              aria-label={`${t('invite.withdraw')}: ${titleOf(invitation)}`}
              onClick={() => {
                withdraw.reset()
                setAsked(invitation)
              }}
            >
              <Icon name="close" size={20} />
            </button>
          </li>
        ))}
      </ul>
      <ConfirmSheet
        title={t('invite.withdraw')}
        text={t('invite.withdrawText')}
        yes={t('invite.withdraw')}
        opened={asked !== undefined}
        busy={withdraw.isPending}
        error={withdraw.error}
        onYes={() => {
          if (asked) withdraw.mutate(asked.id, { onSuccess: () => setAsked(undefined) })
        }}
        onClose={() => setAsked(undefined)}
      />
    </Section>
  )
}
