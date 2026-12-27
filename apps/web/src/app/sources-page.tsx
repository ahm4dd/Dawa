import { Frame } from '@/components/frame'
import { Page } from '@/components/page'
import { useTexts } from '@/lib/i18n'

import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

interface Source {
  readonly name: string
  readonly href: string
  readonly used: MessageKey
  /** Left out where the publisher states no terms. */
  readonly licence?: { readonly name: string; readonly href: string }
}

/** The names and licences are proper names, so they stay as they are in every language. */
const SOURCES: readonly Source[] = [
  {
    name: 'Kurdistan Medicines Control Agency: national master list',
    href: 'https://blazor.kmcakrg.org/master-list',
    used: 'sources.list',
  },
  {
    name: 'KIMADIA, Iraq: awarded purchases',
    href: 'https://kimadia.gov.iq',
    used: 'sources.brands',
  },
  {
    name: 'Health Products Regulatory Authority, Ireland: register of human medicines',
    href: 'https://data.gov.ie/dataset/medicines-authorised-or-transfer-pending-products',
    used: 'sources.brands',
    licence: { name: 'CC BY 4.0', href: 'https://creativecommons.org/licenses/by/4.0/' },
  },
  {
    name: 'Wikidata',
    href: 'https://www.wikidata.org',
    used: 'sources.names',
    licence: { name: 'CC0 1.0', href: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  },
  {
    name: 'Home Office, United Kingdom: controlled drugs list',
    href: 'https://www.gov.uk/government/publications/controlled-drugs-list--2',
    used: 'sources.controlled',
    licence: {
      name: 'Open Government Licence v3.0',
      href: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    },
  },
  {
    name: 'Leraw',
    href: 'https://fontsource.org/fonts/leraw/about',
    used: 'sources.typeface',
    licence: { name: 'SIL Open Font License 1.1', href: 'https://openfontlicense.org' },
  },
]

/** Where the medicine names come from, for everybody, also without signing in (ADR-0027). */
export function SourcesPage(): ReactNode {
  const { t } = useTexts()
  return (
    <Frame>
      <Page title={t('sources.title')} back="/" returns>
        <p className="lead">{t('sources.text')}</p>
        <ul className="rows sources">
          {SOURCES.map(({ name, href, used, licence }) => (
            <li key={name}>
              <a href={href} target="_blank" rel="noreferrer">
                <bdi>{name}</bdi>
              </a>
              <span className="soft">{t(used)}</span>
              <span className="soft small">
                {licence ? (
                  <a href={licence.href} target="_blank" rel="noreferrer">
                    <bdi>{licence.name}</bdi>
                  </a>
                ) : (
                  t('sources.noTerms')
                )}
              </span>
            </li>
          ))}
        </ul>
      </Page>
    </Frame>
  )
}
