import { Button } from '@mantine/core'
import { useId, useState } from 'react'

import { Question } from '@/components/confirm-sheet'
import { ErrorNotice } from '@/components/error-notice'
import { LicenceFields, PaperFields } from '@/features/admin/components/paper-fields'
import { isOutOfDate, useDecision } from '@/features/admin/hooks/use-registration'
import { areOther, licenceFrom, papersFrom, typedPapersOf } from '@/features/admin/lib/papers'
import { useNow } from '@/hooks/use-now'
import { dateKey } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { TypedLicence } from '@/features/admin/lib/papers'
import type { GivenReason, PharmacyDecision, PharmacyRegistration } from '@dawa/contracts'
import type { ReactNode } from 'react'

const REASONS = ['licence-problem', 'owner-request', 'safety', 'other'] as const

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
    case 'correct':
      return <Correction {...rest} />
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
        disabled={isOutOfDate(decide.error)}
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
      disabled={isOutOfDate(decide.error)}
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
        disabled={!isNew || isOutOfDate(decide.error)}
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
  const [typed, setTyped] = useState<TypedLicence>({
    number: pharmacy.licence?.number ?? '',
    authority: pharmacy.licence?.authority ?? '',
    // Empty: the date is what is new, and has to be read from the paper.
    expiresOn: '',
  })
  const licence = licenceFrom(typed, today)
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        if (licence) decide.mutate({ to: 'renew', licence }, { onSuccess: onDone })
      }}
    >
      {pharmacy.participation === 'suspended' ? <p>{t('decide.renewSafety')}</p> : null}
      <LicenceFields typed={typed} onType={setTyped} />
      <ErrorNotice error={decide.error} />
      <Button
        size="lg"
        type="submit"
        loading={decide.isPending}
        disabled={!licence || isOutOfDate(decide.error)}
      >
        {t('decide.renew')}
      </Button>
    </form>
  )
}

/** One administrator who has read the new paper is enough (FR-PHA-008, SRS F.3). */
function Correction({ pharmacy, onDone }: FormProps): ReactNode {
  const { t } = useTexts()
  const decide = useDecision(pharmacy)
  const [typed, setTyped] = useState(() => typedPapersOf(pharmacy.papers))
  const papers = papersFrom(typed, pharmacy.papers)
  const isReady = areOther(pharmacy.papers, papers)
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        if (papers && isReady) decide.mutate({ to: 'correct', papers }, { onSuccess: onDone })
      }}
    >
      <p>{t('decide.correctText')}</p>
      <PaperFields typed={typed} now={pharmacy.papers} onType={setTyped} />
      <ErrorNotice error={decide.error} />
      <Button
        size="lg"
        type="submit"
        loading={decide.isPending}
        disabled={!isReady || isOutOfDate(decide.error)}
      >
        {t('decide.correct')}
      </Button>
    </form>
  )
}
