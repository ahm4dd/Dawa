import { Button, SegmentedControl, TextInput } from '@mantine/core'
import { useState } from 'react'

import { ChoiceMenu } from '@/components/choice-menu'
import { ErrorNotice } from '@/components/error-notice'
import { Sheet } from '@/components/sheet'
import { useInvite } from '@/hooks/use-people'
import { useTexts } from '@/lib/i18n'
import { nameOfPharmacy } from '@/lib/pharmacy-name'

import { IssuedCode } from './issued-code'

import type {
  InvitePersonBody,
  IssuedInvitation,
  NamedPharmacy,
  PharmacyRef,
  StaffRole,
} from '@dawa/contracts'
import type { ReactNode } from 'react'

const KINDS = ['patient', 'staff', 'admin'] as const
type Kind = (typeof KINDS)[number]

interface InviteProps {
  /** The pharmacies to choose from. A single one needs no name, because nobody chooses. */
  readonly pharmacies: readonly NamedPharmacy[] | readonly [PharmacyRef]
  readonly roles: readonly StaffRole[]
  /** An owner invites only for one pharmacy, and only staff. */
  readonly ownPharmacyId?: string
  /** An administrator who looks at one pharmacy. */
  readonly onlyStaff?: boolean
}

/** Makes an invitation, and shows its code once (FR-ACC-025, FR-PHA-030). */
export function Invite({ pharmacies, roles, ownPharmacyId, onlyStaff }: InviteProps): ReactNode {
  const { t } = useTexts()
  const invite = useInvite(ownPharmacyId)
  const [isOpen, setIsOpen] = useState(false)
  const [issued, setIssued] = useState<IssuedInvitation>()
  const [kind, setKind] = useState<Kind>(onlyStaff ? 'staff' : 'patient')
  const [name, setName] = useState('')
  const [role, setRole] = useState<StaffRole>(roles[0] ?? 'assistant')
  const [pharmacyId = pharmacies[0]?.id ?? '', setPharmacyId] = useState<string>()

  const body = (): InvitePersonBody => {
    if (kind === 'patient') return { kind }
    return kind === 'admin' ? { kind, name } : { kind, name, role, pharmacyId }
  }
  return (
    <>
      <Button size="lg" onClick={() => setIsOpen(true)}>
        {t('invite.new')}
      </Button>
      <Sheet title={t('invite.new')} opened={isOpen} onClose={() => setIsOpen(false)}>
        <form
          className="pickup"
          onSubmit={(event) => {
            event.preventDefault()
            invite.mutate(body(), {
              onSuccess: (invitation) => {
                setIsOpen(false)
                setName('')
                setIssued(invitation)
              },
            })
          }}
        >
          {onlyStaff ? null : (
            <SegmentedControl
              fullWidth
              orientation="vertical"
              radius="lg"
              aria-label={t('invite.kind')}
              classNames={{
                root: 'segments',
                indicator: 'segments__drop',
                label: 'segments__label',
              }}
              value={kind}
              onChange={(value) => setKind(value as Kind)}
              data={KINDS.map((value) => ({ value, label: t(`account.kind.${value}`) }))}
            />
          )}
          {kind === 'patient' ? <p className="soft">{t('invite.patientHint')}</p> : null}
          {kind === 'staff' ? (
            <div className="rows">
              {pharmacies.length > 1 ? (
                <div className="row">
                  <span className="row__label">{t('staff.pharmacy')}</span>
                  <ChoiceMenu
                    label={t('staff.pharmacy')}
                    value={pharmacyId}
                    choices={pharmacies.map(({ id, ...pharmacy }) => ({
                      value: id,
                      label: 'name' in pharmacy ? nameOfPharmacy(pharmacy) : '',
                    }))}
                    onChoose={setPharmacyId}
                  />
                </div>
              ) : null}
              <div className="row">
                <span className="row__label">{t('invite.role')}</span>
                <ChoiceMenu
                  label={t('invite.role')}
                  value={role}
                  choices={roles.map((value) => ({ value, label: t(`account.role.${value}`) }))}
                  onChoose={setRole}
                />
              </div>
            </div>
          ) : null}
          {kind === 'patient' ? null : (
            <TextInput
              size="lg"
              required
              withAsterisk={false}
              maxLength={60}
              autoComplete="off"
              classNames={{ input: 'field', label: 'field__label' }}
              label={t('invite.name')}
              description={t('invite.nameHint')}
              value={name}
              onChange={({ currentTarget }) => setName(currentTarget.value)}
            />
          )}
          <ErrorNotice error={invite.error} />
          <Button
            size="lg"
            type="submit"
            loading={invite.isPending}
            disabled={kind !== 'patient' && !name.trim()}
          >
            {t('invite.create')}
          </Button>
        </form>
      </Sheet>
      <IssuedCode invitation={issued} onClose={() => setIssued(undefined)} />
    </>
  )
}
