import { Button, Checkbox } from '@mantine/core'
import { useState } from 'react'

import { Icon } from '@/components/icon'
import { Names } from '@/components/medicine-list'
import { ExactForm } from '@/components/medicine-name'
import { OpeningState } from '@/components/opening'
import { PharmacyFacts } from '@/components/pharmacy-facts'
import { Sheet } from '@/components/sheet'
import { useNow } from '@/hooks/use-now'
import { useTexts } from '@/lib/i18n'
import { openingAt } from '@/lib/opening'

import type { PharmacyDetails, RequestLine } from '@dawa/contracts'
import type { ReactNode } from 'react'

export interface OfferedLine extends RequestLine {
  /** Reserved already, here or elsewhere, so it cannot be chosen (FR-RSP-026). */
  readonly isReserved: boolean
}

interface PharmacyOfferProps {
  readonly pharmacy: PharmacyDetails
  /** What the pharmacy has, in the order of the patient. */
  readonly lines: readonly OfferedLine[]
  /** How many medicines the patient has asked for. */
  readonly asked: number
  readonly busy: boolean
  readonly onReserve: (lineIds: string[]) => void
}

/**
 * A pharmacy that has a medicine (FR-RSP-021). The button takes everything that is still free, and
 * the name opens the details, where the patient can choose.
 */
export function PharmacyOffer(offer: PharmacyOfferProps): ReactNode {
  const { pharmacy, lines, asked, busy, onReserve } = offer
  const { t, language } = useTexts()
  const [isOpen, setIsOpen] = useState(false)
  // FR-RSP-025: whoever wants to reserve must be able to go there.
  const canReserve = openingAt(pharmacy.openings, useNow()).isOpen
  const name = t('pharmacy.name', { number: pharmacy.number })
  const free = lines.filter(({ isReserved }) => !isReserved).map(({ id }) => id)
  return (
    <div className="row offer enter" data-several={asked > 1}>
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
            <Names names={lines.map(({ medicine }) => medicine.name)} />
          </span>
        ) : null}
        <OpeningState openings={pharmacy.openings} />
        <span className="soft">{pharmacy.address[language]}</span>
      </button>
      {canReserve ? (
        <Button
          size="md"
          disabled={busy}
          aria-label={`${t('patient.reserve')}: ${name}`}
          onClick={() => onReserve(free)}
        >
          {t('patient.reserve')}
        </Button>
      ) : null}
      <Sheet title={name} opened={isOpen} onClose={() => setIsOpen(false)}>
        <Details
          {...offer}
          canReserve={canReserve}
          free={free}
          onReserve={(lineIds) => {
            setIsOpen(false)
            onReserve(lineIds)
          }}
        />
      </Sheet>
    </div>
  )
}

interface DetailsProps extends PharmacyOfferProps {
  readonly canReserve: boolean
  readonly free: readonly string[]
}

function Details({
  pharmacy,
  lines,
  asked,
  busy,
  canReserve,
  free,
  onReserve,
}: DetailsProps): ReactNode {
  const { t } = useTexts()
  // What the patient does not want from here. All others are taken, also if the list changes.
  const [without, setWithout] = useState<readonly string[]>([])
  const chosen = free.filter((id) => !without.includes(id))
  return (
    <div className="pickup">
      {asked > 1 ? (
        <Checkbox.Group
          label={t('offer.choose')}
          value={chosen}
          onChange={(next) => setWithout(free.filter((id) => !next.includes(id)))}
        >
          <div className="rows offered">
            {lines.map(({ id, medicine, packs, isReserved }) => (
              <Checkbox
                key={id}
                value={id}
                size="md"
                disabled={isReserved || !canReserve}
                className="row"
                label={<bdi>{[medicine.name, medicine.strength].filter(Boolean).join(' · ')}</bdi>}
                description={
                  <>
                    {isReserved ? t('offer.reserved') : t('packs.count', { packs })}
                    {' · '}
                    <ExactForm medicine={medicine} />
                  </>
                }
              />
            ))}
          </div>
        </Checkbox.Group>
      ) : null}
      <OpeningState openings={pharmacy.openings} />
      <PharmacyFacts pharmacy={pharmacy} />
      {canReserve ? (
        <Button size="lg" disabled={busy || chosen.length === 0} onClick={() => onReserve(chosen)}>
          {asked > 1 ? t('offer.reserveSome', { count: chosen.length }) : t('patient.reserve')}
        </Button>
      ) : null}
    </div>
  )
}
