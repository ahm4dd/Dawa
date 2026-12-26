import { demoAddresses, done } from '@dawa/contracts'
import { Button } from '@mantine/core'
import { useElementSize } from '@mantine/hooks'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { ChoiceMenu } from '@/components/choice-menu'
import { ErrorNotice } from '@/components/error-notice'
import { Frame } from '@/components/frame'
import { Notice } from '@/components/notice'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { LanguageMenu } from '@/components/settings'
import { get, post } from '@/lib/api'
import { useTexts } from '@/lib/i18n'
import { useLive } from '@/lib/use-live'
import { usePharmacies } from '@/lib/use-pharmacies'

import { QrCode } from './qr-code'

import type { ReactNode } from 'react'

/** A common phone, in pixels. */
const PHONE = { width: 390, height: 780 }

/** For the laptop: every screen side by side, and a code that opens each one on a phone. */
export function DemoPage(): ReactNode {
  const { t } = useTexts()
  const { connected } = useLive('/v1/streams/public')
  const pharmacies = usePharmacies()
  const reset = useMutation({ mutationFn: async () => post('/v1/demo/reset', done) })
  const screens = [
    { path: '/patient', name: t('start.patient') },
    ...(pharmacies.data ?? []).map(({ number }) => ({
      path: `/pharmacy/${number}`,
      name: t('pharmacy.name', { number }),
    })),
  ]
  return (
    <Frame connected={connected} layout="wide">
      <Page
        title={t('demo.title')}
        aside={
          <>
            <LanguageMenu />
            <Button variant="default" loading={reset.isPending} onClick={() => reset.mutate()}>
              {t('demo.reset')}
            </Button>
          </>
        }
      >
        <ErrorNotice error={reset.error ?? pharmacies.error} />
        <div className="tiles">
          {screens.map((screen) => (
            <Phone key={screen.path} {...screen} />
          ))}
        </div>
        <PhoneCodes screens={screens} />
      </Page>
    </Frame>
  )
}

interface Screen {
  readonly path: string
  readonly name: string
}

/** A page in the size of a real phone, made smaller until it fits beside the others. */
function Phone({ path, name }: Screen): ReactNode {
  const { ref, width } = useElementSize()
  const scale = Math.min(1, width / PHONE.width)
  return (
    <figure className="phone">
      <div ref={ref} className="phone__screen" style={{ height: PHONE.height * scale }}>
        {/* Our own pages, which need scripts and the stored language, so a sandbox adds nothing. */}
        {/* oxlint-disable-next-line react/iframe-missing-sandbox */}
        <iframe src={path} title={name} {...PHONE} style={{ transform: `scale(${scale})` }} />
      </div>
      <figcaption>{name}</figcaption>
    </figure>
  )
}

function PhoneCodes({ screens }: { readonly screens: readonly Screen[] }): ReactNode {
  const { t } = useTexts()
  const network = useQuery({
    queryKey: ['demo', 'addresses'],
    queryFn: async () => get('/v1/demo/addresses', demoAddresses),
  })
  const [chosen, setChosen] = useState<string>()
  if (!network.data) return null
  const { addresses } = network.data
  const address = addresses.find((each) => each === chosen) ?? addresses[0]
  if (!address) return <Notice>{t('demo.noNetwork')}</Notice>
  return (
    <Section title={t('demo.phones')}>
      {addresses.length > 1 ? (
        <div>
          <ChoiceMenu
            label={t('demo.address')}
            value={address}
            choices={addresses.map((value) => ({ value, label: value.replace('http://', '') }))}
            onChoose={setChosen}
          />
        </div>
      ) : null}
      <div className="tiles">
        {screens.map(({ path, name }) => (
          <div key={path} className="card code-tile">
            <QrCode text={address + path} label={name} />
            <div>
              <strong>{name}</strong>
              <span className="soft">
                <bdi>
                  {address.replace('http://', '')}
                  <wbr />
                  {path}
                </bdi>
              </span>
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}
