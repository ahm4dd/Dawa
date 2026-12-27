import { Button } from '@mantine/core'
import { useState } from 'react'

import { Question } from '@/components/confirm-sheet'
import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Section } from '@/components/section'
import { Sheet } from '@/components/sheet'
import { useLast } from '@/hooks/use-last'
import { useChangeRole, useNewDevice, useRemoveMember, useStaff } from '@/hooks/use-people'
import { useTexts } from '@/lib/i18n'
import { usePerson } from '@/lib/session'

import { Invite } from './invite-sheet'
import { IssuedCode } from './issued-code'
import { OpenInvitations } from './open-invitations'

import type { IssuedInvitation, PharmacyRef, StaffMember } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** The people of one pharmacy, for its owner or an administrator (FR-PHA-030, FR-PHA-032). */
export function Team({ pharmacy }: { readonly pharmacy: PharmacyRef }): ReactNode {
  const { t } = useTexts()
  const { id: ownId, kind } = usePerson()
  const staff = useStaff(pharmacy.id)
  const [chosen, setChosen] = useState<StaffMember>()
  const shown = useLast(chosen)
  const [issued, setIssued] = useState<IssuedInvitation>()
  const { members = [], invitations = [] } = staff.data ?? {}
  const hasOwner = members.some(({ role }) => role === 'owner')
  const isAdmin = kind === 'admin'
  return (
    <>
      <ErrorNotice error={staff.error} />
      {staff.data ? (
        <>
          {members.length === 0 ? <p className="soft">{t('team.none')}</p> : null}
          <ul className="rows">
            {members.map((member) => (
              <Member
                key={member.accountId}
                member={member}
                isSelf={member.accountId === ownId}
                onChoose={() => setChosen(member)}
              />
            ))}
          </ul>
          <Invite
            // Another choice of roles starts a new form.
            key={String(hasOwner)}
            onlyStaff
            pharmacies={[pharmacy]}
            roles={hasOwner ? ['assistant', 'pharmacist'] : ['owner']}
            {...(!isAdmin && { ownPharmacyId: pharmacy.id })}
          />
          <OpenInvitations invitations={invitations} pharmacyId={pharmacy.id} />
        </>
      ) : null}
      {shown ? (
        <MemberSheet
          member={shown}
          opened={chosen !== undefined}
          pharmacyId={pharmacy.id}
          onIssued={setIssued}
          onClose={() => setChosen(undefined)}
        />
      ) : null}
      <IssuedCode invitation={issued} onClose={() => setIssued(undefined)} />
    </>
  )
}

interface MemberProps {
  readonly member: StaffMember
  readonly isSelf: boolean
  readonly onChoose: () => void
}

function Member({ member: { name, role }, isSelf, onChoose }: MemberProps): ReactNode {
  const { t } = useTexts()
  const about = (
    <span className="row__label">
      <bdi>{name}</bdi>
      <small>
        {[t(`account.role.${role}`), isSelf && t('team.you')].filter(Boolean).join(' · ')}
      </small>
    </span>
  )
  if (isSelf) return <li className="row">{about}</li>
  return (
    <li>
      <button type="button" className="row" onClick={onChoose}>
        {about}
        <Icon name="next" size={20} />
      </button>
    </li>
  )
}

interface MemberSheetProps {
  readonly member: StaffMember
  readonly opened: boolean
  readonly pharmacyId: string
  readonly onIssued: (invitation: IssuedInvitation) => void
  readonly onClose: () => void
}

/** What can be done for one person. Each step says first what it does. */
function MemberSheet({
  member: { accountId, name, role },
  opened,
  pharmacyId,
  onIssued,
  onClose,
}: MemberSheetProps): ReactNode {
  const { t } = useTexts()
  const [asked, setAsked] = useState<'role' | 'device' | 'remove'>()
  const change = useChangeRole(pharmacyId, accountId)
  const device = useNewDevice(accountId, pharmacyId)
  const remove = useRemoveMember(pharmacyId, accountId)
  const other = role === 'assistant' ? 'pharmacist' : 'assistant'
  const makeOther = t('team.make', { role: t(`account.role.${other}`) })
  const steps = {
    role: {
      title: makeOther,
      text: t('team.changeText', { name }),
      work: change,
      start: () => change.mutate(other, { onSuccess: onClose }),
    },
    device: {
      title: t('team.newDevice'),
      text: t('team.newDeviceText', { name }),
      work: device,
      start: () =>
        device.mutate(undefined, {
          onSuccess: (invitation) => {
            onClose()
            onIssued(invitation)
          },
        }),
    },
    remove: {
      title: t('team.remove'),
      text: t('team.removeText', { name }),
      work: remove,
      start: () => remove.mutate(undefined, { onSuccess: onClose }),
    },
  }
  const step = asked && steps[asked]
  // The next person starts with all choices again.
  const [wasOpened, setWasOpened] = useState(opened)
  if (opened !== wasOpened) {
    setWasOpened(opened)
    if (opened) setAsked(undefined)
  }
  const ask = (next: keyof typeof steps): void => {
    steps[next].work.reset()
    setAsked(next)
  }
  return (
    <Sheet title={step?.title ?? t('team.change', { name })} opened={opened} onClose={onClose}>
      {step ? (
        <Question
          text={step.text}
          yes={step.title}
          busy={step.work.isPending}
          error={step.work.error}
          onYes={step.start}
          onClose={onClose}
        />
      ) : (
        <div className="pickup">
          {/* The owner changes only with a transfer, which does not exist yet (FR-PHA-033). */}
          {role === 'owner' ? null : (
            <Button size="lg" variant="default" onClick={() => ask('role')}>
              {makeOther}
            </Button>
          )}
          <Button size="lg" variant="default" onClick={() => ask('device')}>
            {t('team.newDevice')}
          </Button>
          <Button size="lg" variant="default" onClick={() => ask('remove')}>
            {t('team.remove')}
          </Button>
        </div>
      )}
    </Sheet>
  )
}

/** The title of the page, and who belongs to it. */
export function TeamSection({ pharmacy }: { readonly pharmacy: PharmacyRef }): ReactNode {
  const { t } = useTexts()
  return (
    <Section title={t('team.title')}>
      <Team pharmacy={pharmacy} />
    </Section>
  )
}
