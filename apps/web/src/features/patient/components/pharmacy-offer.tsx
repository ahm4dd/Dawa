import { Button, Checkbox } from '@mantine/core'
import { useState } from 'react'

import { Icon } from '@/components/icon'
import { nameOf, shownOf } from '@/components/line-name'
import { Names } from '@/components/medicine-list'
import { ExactForm, MedicineName } from '@/components/medicine-name'
import { Notice } from '@/components/notice'
import { OpeningState } from '@/components/opening'
import { PharmacyFacts } from '@/components/pharmacy-facts'
import { Quantity } from '@/components/quantity'
import { Sheet } from '@/components/sheet'
import { useNow } from '@/hooks/use-now'
import { useTexts } from '@/lib/i18n'
import { openingAt } from '@/lib/opening'

import type { PatientRequest, PharmacyDetails, RequestLine, ReserveInput } from '@dawa/contracts'
import type { ReactNode } from 'react'

type Offered = PatientRequest['offers'][number]['lines'][number]

export interface OfferedLine extends RequestLine, Pick<Offered, 'answer' | 'offered'> {
  /** Reserved already, here or elsewhere, so it cannot be chosen (FR-RSP-026). */
  readonly isReserved: boolean
}

/** A pharmacist says which medicine a typed name means, and the patient has to agree (FR-RES-003). */
const isMeant = ({ answer, offered }: OfferedLine): boolean =>
  answer === 'alternative' && offered !== null

/** The medicines that the patient accepts for typed names, exactly as this page has shown them. */
export const acceptedIn = (lines: readonly OfferedLine[]): ReserveInput['accepted'] =>
  lines.flatMap(({ id, answer, offered }) =>
    answer === 'alternative' && offered
      ? [{ lineId: id, medicineId: offered.medicine.id, packs: offered.packs }]
      : [],
  )

/** If the pharmacist chooses something else meanwhile, it is a new question to the patient. */
const choiceKey = ({ id, offered }: OfferedLine): string =>
  [id, offered?.medicine.id, offered?.packs].join(' ')

interface PharmacyOfferProps {
  readonly pharmacy: PharmacyDetails
  /** What the pharmacy has, in the order of the patient. */
  readonly lines: readonly OfferedLine[]
  /** How many medicines the patient has asked for. */
  readonly asked: number
  readonly busy?: boolean
  /** Missing if nothing can be reserved any more. */
  readonly onReserve?: (lines: readonly OfferedLine[]) => void
}

/**
 * A pharmacy that has a medicine (FR-RSP-021). The button takes everything that is still free, and
 * the name opens the details, where the patient can choose. For a typed name, the button opens them
 * too, so that nobody reserves a medicine without having read which one it is.
 */
export function PharmacyOffer(offer: PharmacyOfferProps): ReactNode {
  const { pharmacy, lines, asked, busy = false, onReserve } = offer
  const { t, language } = useTexts()
  const [isOpen, setIsOpen] = useState(false)
  // FR-RSP-025: whoever wants to reserve must be able to go there.
  const isOpenNow = openingAt(pharmacy.openings, useNow()).isOpen
  const canReserve = isOpenNow && onReserve !== undefined
  const name = t('pharmacy.name', { number: pharmacy.number })
  const free = lines.filter(({ isReserved, answer }) => !isReserved && answer !== 'unlisted')
  const mustLook = free.some((line) => isMeant(line))
  const button = t(mustLook ? 'offer.look' : 'patient.reserve')
  const [only] = lines
  return (
    <div className="row offer enter" data-several={asked > 1 || mustLook}>
      <button
        type="button"
        className="offer__about"
        aria-label={`${t('pharmacy.details')}: ${name}`}
        onClick={() => setIsOpen(true)}
      >
        <span className="offer__name">
          {name}
          <Icon name="next" size={16} />
        </span>
        {asked > 1 ? (
          <span className="offer__has">
            <strong>{t('offer.has', { count: lines.length, all: asked })}</strong>
            <Names names={lines.map((line) => shownOf(line, t).name)} />
          </span>
        ) : null}
        {asked === 1 && only?.answer === 'alternative' && only.offered ? (
          <span className="offer__has offer__means">
            <span className="soft">{t('offer.means')}</span>
            <strong>
              <bdi>{nameOf(only.offered, t)}</bdi>
            </strong>
          </span>
        ) : null}
        {free.length === 0 && lines.some(({ answer }) => answer === 'unlisted') ? (
          <span className="soft">{t('offer.unlisted')}</span>
        ) : null}
        <OpeningState openings={pharmacy.openings} />
        <span className="soft">{pharmacy.address[language]}</span>
      </button>
      {canReserve && free.length > 0 ? (
        <Button
          size="md"
          disabled={busy}
          aria-label={`${button}: ${name}`}
          onClick={() => (mustLook ? setIsOpen(true) : onReserve?.(free))}
        >
          {button}
        </Button>
      ) : null}
      <Sheet title={name} opened={isOpen} onClose={() => setIsOpen(false)}>
        <Details
          {...offer}
          canReserve={canReserve}
          free={free}
          onReserve={(chosen) => {
            setIsOpen(false)
            onReserve?.(chosen)
          }}
        />
      </Sheet>
    </div>
  )
}

interface DetailsProps extends PharmacyOfferProps {
  readonly onReserve: (lines: readonly OfferedLine[]) => void
  readonly canReserve: boolean
  readonly free: readonly OfferedLine[]
}

function Details({
  pharmacy,
  lines,
  asked,
  busy = false,
  canReserve,
  free,
  onReserve,
}: DetailsProps): ReactNode {
  const { t } = useTexts()
  // What the patient has changed. A medicine of the list is taken unless somebody takes it out,
  // also if the list changes. What a pharmacist has chosen is taken only if somebody ticks it.
  const [changed, setChanged] = useState<readonly string[]>([])
  const chosen =
    asked > 1 ? free.filter((line) => isMeant(line) === changed.includes(choiceKey(line))) : free
  const hasMeant = free.some((line) => isMeant(line))
  // With one medicine there is no tick that a change could take away. So a change takes the button
  // away, and nobody accepts under their finger what they have not read (FR-RES-003).
  const [only] = free
  const offered = asked === 1 && only && isMeant(only) ? choiceKey(only) : ''
  const [read, setRead] = useState(offered)
  const hasChanged = offered !== '' && offered !== read
  // The button to reserve comes where the other one was. The second half of a double tap must not
  // hit it.
  const [isTooSoon, setIsTooSoon] = useState(false)
  const haveRead = (): void => {
    setRead(offered)
    setIsTooSoon(true)
    setTimeout(() => setIsTooSoon(false), 600)
  }
  return (
    <div className="pickup">
      {asked > 1 ? (
        <Checkbox.Group
          label={t('offer.choose')}
          value={chosen.map(({ id }) => id)}
          onChange={(next) =>
            setChanged(
              free
                .filter((line) => isMeant(line) === next.includes(line.id))
                .map((line) => choiceKey(line)),
            )
          }
        >
          <div className="rows offered">
            {lines.map((line) => (
              <OfferedRow key={line.id} line={line} canReserve={canReserve} />
            ))}
          </div>
        </Checkbox.Group>
      ) : (
        lines.map((line) => <Meant key={line.id} line={line} />)
      )}
      {hasMeant ? <p className="soft">{t('offer.check')}</p> : null}
      <div role="status">
        {hasChanged ? <Notice kind="problem">{t('error.offerChanged')}</Notice> : null}
      </div>
      <OpeningState openings={pharmacy.openings} />
      <PharmacyFacts pharmacy={pharmacy} />
      {canReserve && hasChanged ? (
        <Button key="read" size="lg" className="pickup__done" onClick={haveRead}>
          {t('offer.haveRead')}
        </Button>
      ) : canReserve && free.length > 0 ? (
        <Button
          key="reserve"
          size="lg"
          className="pickup__done"
          disabled={busy || isTooSoon || chosen.length === 0}
          onClick={() => onReserve(chosen)}
        >
          {asked > 1
            ? t('offer.reserveSome', { count: chosen.length })
            : t(hasMeant ? 'offer.accept' : 'patient.reserve')}
        </Button>
      ) : null}
    </div>
  )
}

/** For one typed name: the words of the patient, and below them the medicine of the pharmacist. */
function Meant({ line }: { readonly line: OfferedLine }): ReactNode {
  const { t } = useTexts()
  if (line.medicine) return null
  const wrote = (
    <p>
      <span className="soft">{t('offer.typed')}</span> <bdi>{nameOf(line, t)}</bdi>
    </p>
  )
  if (!line.offered) {
    return (
      <>
        {wrote}
        <p>{t('offer.unlisted')}</p>
      </>
    )
  }
  return (
    <>
      {wrote}
      <p className="soft">{t('offer.means')}</p>
      <div className="card card--line">
        <MedicineName medicine={line.offered.medicine} />
        <Quantity packs={line.offered.packs} size={34} />
      </div>
    </>
  )
}

interface OfferedRowProps {
  readonly line: OfferedLine
  readonly canReserve: boolean
}

function OfferedRow({ line, canReserve }: OfferedRowProps): ReactNode {
  const { t } = useTexts()
  const { id, medicine, packs, answer, offered, isReserved } = line
  const isUnlisted = answer === 'unlisted'
  // A typed name shows the medicine that the pharmacist means, because that is what is reserved.
  const shown = medicine ?? offered?.medicine
  return (
    <Checkbox
      value={id}
      size="md"
      disabled={isReserved || !canReserve || isUnlisted}
      className="row"
      label={
        <bdi>
          {shown ? [shown.name, shown.strength].filter(Boolean).join(' · ') : nameOf(line, t)}
        </bdi>
      }
      description={
        <>
          {isReserved
            ? t('offer.reserved')
            : isUnlisted
              ? t('offer.unlisted')
              : t('packs.count', { packs: offered?.packs ?? packs })}
          {shown ? (
            <>
              {' · '}
              <ExactForm medicine={shown} />
            </>
          ) : null}
          {medicine || !shown ? null : (
            <span className="offered__typed">
              {t('offer.typed')} <bdi>{nameOf(line, t)}</bdi>
            </span>
          )}
        </>
      }
    />
  )
}
