import { Button, TextInput } from '@mantine/core'
import { useId, useState } from 'react'

import { Question } from '@/components/confirm-sheet'
import { ErrorNotice } from '@/components/error-notice'
import { useDecision } from '@/features/admin/hooks/use-registration'
import { useNow } from '@/hooks/use-now'
import { dateKey } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { GivenReason, PharmacyDecision, PharmacyRegistration } from '@dawa/contracts'
import type { ReactNode } from 'react'

const REASONS = ['licence-problem', 'owner-request', 'safety', 'other'] as const
const field = { input: 'field', label: 'field__label' }

interface FormProps {
  /** As it was when the question came up. */
  readonly pharmacy: PharmacyRegistration
  readonly onDone: () => void
}

/** Says what will happen, and asks for what the decision needs (FR-ADM-002, FR-ADM-004). */
export function DecisionForm({
  decision,
  ...rest
}: FormProps & { readonly decision: PharmacyDecision }): ReactNode {
  switch (decision) {
    case 'renew':
      return <Renewal {...rest} />
    case 'reject':
    case 'suspend':
      return <WithReason to={decision} {...rest} />
    case 'deactivate':
      return <Farewell {...rest} />
    default:
      return <Welcome to={decision} {...rest} />
  }
}

function Welcome({
  to,
  pharmacy,
  onDone,
}: FormProps & { readonly to: 'verify' | 'reinstate' }): ReactNode {
  const { t } = useTexts()
  const decide = useDecision(pharmacy)
  return (
    <div className="pickup">
      <p>{t(`decide.${to}Text`)}</p>
      <ErrorNotice error={decide.error} />
      <Button
        size="lg"
        loading={decide.isPending}
        onClick={() => decide.mutate({ to }, { onSuccess: onDone })}
      >
        {t(`decide.${to}`)}
      </Button>
    </div>
  )
}

function Farewell({ pharmacy, onDone }: FormProps): ReactNode {
  const { t } = useTexts()
  const decide = useDecision(pharmacy)
  return (
    <Question
      text={t(pharmacy.reason ? 'decide.deactivateLater' : 'decide.deactivateText')}
      yes={t('decide.deactivate')}
      busy={decide.isPending}
      error={decide.error}
      onYes={() => decide.mutate({ to: 'deactivate' }, { onSuccess: onDone })}
      onClose={onDone}
    />
  )
}

function WithReason({
  to,
  pharmacy,
  onDone,
}: FormProps & { readonly to: 'reject' | 'suspend' }): ReactNode {
  const { t } = useTexts()
  const decide = useDecision(pharmacy)
  const whyId = useId()
  const [reason, setReason] = useState<GivenReason>()
  const isNew = reason !== undefined && reason !== pharmacy.reason
  // One that is suspended already has no reservations any more.
  const words = to === 'suspend' && pharmacy.reason ? 'otherReason' : to
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        if (isNew) decide.mutate({ to, reason }, { onSuccess: onDone })
      }}
    >
      <p>{t(`decide.${words}Text`)}</p>
      <p id={whyId} className="field__label">
        {t('decide.why')}
      </p>
      <div className="kinds" role="group" aria-labelledby={whyId}>
        {REASONS.map((each) => (
          <button
            key={each}
            type="button"
            className="kind"
            aria-pressed={each === (reason ?? pharmacy.reason)}
            onClick={() => setReason(each)}
          >
            {t(`decide.${each}`)}
          </button>
        ))}
      </div>
      <ErrorNotice error={decide.error} />
      <Button
        size="lg"
        type="submit"
        className="danger"
        loading={decide.isPending}
        disabled={!isNew}
      >
        {t(`decide.${words}`)}
      </Button>
    </form>
  )
}

function Renewal({ pharmacy, onDone }: FormProps): ReactNode {
  const { t } = useTexts()
  const decide = useDecision(pharmacy)
  const today = dateKey(useNow())
  const [number, setNumber] = useState(pharmacy.licence?.number ?? '')
  const [authority, setAuthority] = useState(pharmacy.licence?.authority ?? '')
  // Empty: the date is what is new, and has to be read from the paper.
  const [expiresOn, setExpiresOn] = useState('')
  const isReady = number.trim() !== '' && authority.trim() !== '' && expiresOn >= today
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        if (!isReady) return
        decide.mutate(
          { to: 'renew', licence: { number, authority, expiresOn } },
          { onSuccess: onDone },
        )
      }}
    >
      {pharmacy.participation === 'suspended' ? <p>{t('decide.renewSafety')}</p> : null}
      <TextInput
        size="lg"
        autoComplete="off"
        maxLength={60}
        classNames={field}
        dir={number ? 'auto' : undefined}
        label={t('papers.licence')}
        value={number}
        onChange={({ currentTarget }) => setNumber(currentTarget.value)}
      />
      <TextInput
        size="lg"
        autoComplete="off"
        maxLength={120}
        classNames={field}
        dir={authority ? 'auto' : undefined}
        label={t('papers.authority')}
        value={authority}
        onChange={({ currentTarget }) => setAuthority(currentTarget.value)}
      />
      <TextInput
        size="lg"
        type="date"
        min={today}
        max="2100-01-01"
        classNames={field}
        label={t('papers.until')}
        value={expiresOn}
        onChange={({ currentTarget }) => setExpiresOn(currentTarget.value)}
      />
      <ErrorNotice error={decide.error} />
      <Button size="lg" type="submit" loading={decide.isPending} disabled={!isReady}>
        {t('decide.renew')}
      </Button>
    </form>
  )
}
