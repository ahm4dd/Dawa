import { Button } from '@mantine/core'
import { useState } from 'react'

import { Icon } from '@/components/icon'
import { OpeningState } from '@/components/opening'
import { PharmacyFacts } from '@/components/pharmacy-facts'
import { Sheet } from '@/components/sheet'
import { useTexts } from '@/lib/i18n'
import { openingAt } from '@/lib/opening'
import { useNow } from '@/lib/use-now'

import type { PharmacyDetails } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface PharmacyOfferProps {
  readonly pharmacy: PharmacyDetails
  readonly busy: boolean
  readonly onReserve: () => void
}

/** A pharmacy that has the medicine (FR-RSP-021). Its name opens the details. */
export function PharmacyOffer({ pharmacy, busy, onReserve }: PharmacyOfferProps): ReactNode {
  const { t, language } = useTexts()
  const [isOpen, setIsOpen] = useState(false)
  // FR-RSP-025: whoever wants to reserve must be able to go there.
  const canReserve = openingAt(pharmacy.openings, useNow()).isOpen
  const name = t('pharmacy.name', { number: pharmacy.number })
  return (
    <div className="row offer enter">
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
        <OpeningState openings={pharmacy.openings} />
        <span className="soft">{pharmacy.address[language]}</span>
      </button>
      {canReserve ? (
        <Button
          size="md"
          disabled={busy}
          aria-label={`${t('patient.reserve')}: ${name}`}
          onClick={onReserve}
        >
          {t('patient.reserve')}
        </Button>
      ) : null}
      <Sheet title={name} opened={isOpen} onClose={() => setIsOpen(false)}>
        <div className="pickup">
          <OpeningState openings={pharmacy.openings} />
          <PharmacyFacts pharmacy={pharmacy} />
          {canReserve ? (
            <Button
              size="lg"
              disabled={busy}
              onClick={() => {
                setIsOpen(false)
                onReserve()
              }}
            >
              {t('patient.reserve')}
            </Button>
          ) : null}
        </div>
      </Sheet>
    </div>
  )
}
