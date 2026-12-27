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
import {
  changedBy,
  chosenOf,
  hasNews,
  isFewer,
  isMeant,
  toRead,
} from '@/features/patient/lib/offered'
import { useNow } from '@/hooks/use-now'
import { useTexts } from '@/lib/i18n'
import { openingAt } from '@/lib/opening'

import type { OfferedLine } from '@/features/patient/lib/offered'
import type { PharmacyDetails } from '@dawa/contracts'
import type { ReactNode } from 'react'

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
 * the name opens the details, where the patient can choose. If something is not what was asked for,
 * the button opens them too: nobody reserves without having read which medicine and how many packs.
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
  const hasMeant = free.some((line) => isMeant(line))
  const mustLook = hasMeant || free.some((line) => isFewer(line))
  const button = t(hasMeant ? 'offer.look' : mustLook ? 'offer.see' : 'patient.reserve')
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
        {asked === 1 && only?.answer === 'partial' && only.offered ? (
          <span className="offer__has">
            <strong>{t('packs.of', { packs: only.offered.packs, all: only.packs })}</strong>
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
  // What the patient has done with the ticks.
  const [changed, setChanged] = useState<readonly string[]>([])
  const chosen = chosenOf(free, changed, asked)
  const hasMeant = free.some((line) => isMeant(line))
  const [only] = free
  // What nobody has to tick could change under the finger of the patient. So a change takes the
  // button away until it is read (FR-RES-003).
  const [read, setRead] = useState<readonly string[]>(() => toRead(free, asked))
  const hasChanged = hasNews(free, read, asked)
  // The button to reserve comes where the other one was. The second half of a double tap must not
  // hit it.
  const [isTooSoon, setIsTooSoon] = useState(false)
  const haveRead = (): void => {
    setRead(toRead(free, asked))
    setIsTooSoon(true)
    setTimeout(() => setIsTooSoon(false), 600)
  }
  return (
    <div className="pickup">
      {asked > 1 ? (
        <Checkbox.Group
          label={t('offer.choose')}
          value={chosen.map(({ id }) => id)}
          onChange={(next) => setChanged(changedBy(free, next))}
        >
          <div className="rows offered">
            {lines.map((line) => (
              <OfferedRow key={line.id} line={line} canReserve={canReserve} />
            ))}
          </div>
        </Checkbox.Group>
      ) : (
        lines.map((line) => <Different key={line.id} line={line} />)
      )}
      {hasMeant ? <p className="soft">{t('offer.check')}</p> : null}
      {free.some((line) => isFewer(line)) ? <p className="soft">{t('offer.fewer')}</p> : null}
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
            : hasMeant
              ? t('offer.accept')
              : only && isFewer(only)
                ? t('offer.reservePacks', { packs: only.offered?.packs ?? 0 })
                : t('patient.reserve')}
        </Button>
      ) : null}
    </div>
  )
}

/**
 * What is not as the patient asked, for one medicine. For a typed name: the words of the patient, and
 * below them the medicine of the pharmacist. For a listed one: how many packs there are.
 */
function Different({ line }: { readonly line: OfferedLine }): ReactNode {
  const { t } = useTexts()
  if (line.medicine) {
    return isFewer(line) ? (
      <div className="card card--line">
        <MedicineName medicine={line.medicine}>
          <strong>{t('packs.of', { packs: line.offered?.packs ?? 0, all: line.packs })}</strong>
        </MedicineName>
      </div>
    ) : null
  }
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
              : isFewer(line)
                ? t('packs.of', { packs: offered?.packs ?? 0, all: packs })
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
