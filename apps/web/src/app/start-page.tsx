import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Frame } from '@/components/frame'
import { Icon } from '@/components/icon'
import { LanguageMenu } from '@/components/language-menu'
import { MedicinePicture } from '@/components/medicine-picture'
import { Page } from '@/components/page'
import { useLive } from '@/hooks/use-live'
import { useDemoPharmacies } from '@/hooks/use-pharmacies'
import { useTexts } from '@/lib/i18n'
import { nameOfPharmacy } from '@/lib/pharmacy-name'

import type { ReactNode } from 'react'

/** Only decoration: one picture of each form, in different colours. */
const PICTURES = [
  { name: 'Insulin glargine', form: 'injection' },
  { name: 'Omeprazole', form: 'capsule' },
  { name: 'Salbutamol', form: 'inhaler' },
  { name: 'Paracetamol', form: 'syrup' },
  { name: 'Warfarin', form: 'tablet' },
  { name: 'Oral rehydration salts', form: 'sachet' },
] as const

/** The first page of the demo, where anyone can be anyone. */
export function StartPage(): ReactNode {
  const { t } = useTexts()
  const { connected } = useLive(null)
  const pharmacies = useDemoPharmacies()
  return (
    <Frame connected={connected}>
      <Page title={t('app.name')} aside={<LanguageMenu />}>
        <div className="shelf" aria-hidden="true">
          {PICTURES.map((picture) => (
            <MedicinePicture key={picture.form} medicine={picture} size={92} />
          ))}
        </div>
        <h2 className="question">{t('start.choose')}</h2>
        <Link to="/patient" className="role role--main">
          {t('start.patient')}
          <Icon name="next" />
        </Link>
        <div className="rows">
          {pharmacies.data?.map(({ id, number, name }) => (
            <Link
              key={id}
              className="row"
              to="/pharmacy/$number"
              params={{ number: String(number) }}
            >
              <span className="row__label">{nameOfPharmacy({ name })}</span>
              <Icon name="next" size={20} />
            </Link>
          ))}
        </div>
        <ErrorNotice error={pharmacies.error} />
        <Link to="/demo" className="quiet-link">
          {t('start.demo')}
        </Link>
        <Link to="/sources" className="quiet-link">
          {t('sources.title')}
        </Link>
      </Page>
    </Frame>
  )
}
