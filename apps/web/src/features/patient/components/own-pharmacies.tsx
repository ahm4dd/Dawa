import { Button } from '@mantine/core'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { OpeningState } from '@/components/opening'
import { Section } from '@/components/section'
import { usePharmacies } from '@/features/patient/hooks/use-patient'
import { useTexts } from '@/lib/i18n'
import { nameOfPharmacy } from '@/lib/pharmacy-name'

import type { ReactNode } from 'react'

const HERE = 3

/** Where the patient has reserved before, to find the way there again. */
export function OwnPharmacies(): ReactNode {
  const { t, language } = useTexts()
  const { data = [], error } = usePharmacies()
  const [isAll, setIsAll] = useState(false)
  if (data.length === 0) return <ErrorNotice error={error} />
  return (
    <Section title={t('pharmacies.title')}>
      <div className="rows">
        {data.slice(0, isAll ? data.length : HERE).map(({ id, name, address, current }) => (
          <Link
            key={id}
            className="row"
            to="/patient/activity/pharmacies/$pharmacyId"
            params={{ pharmacyId: id }}
          >
            <Icon name="pharmacy" size={28} />
            <span className="named__text">
              <strong>{nameOfPharmacy({ name })}</strong>
              {current ? (
                <OpeningState openings={current.openings} />
              ) : (
                <span>{t('pharmacies.away')}</span>
              )}
              <span className="soft">{address[language]}</span>
            </span>
            <Icon name="next" size={20} />
          </Link>
        ))}
      </div>
      {data.length > HERE && !isAll ? (
        <Button variant="default" size="lg" onClick={() => setIsAll(true)}>
          {t('history.more')}
        </Button>
      ) : null}
    </Section>
  )
}
