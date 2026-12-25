import { demoAddresses, done } from '@dawa/contracts'
import {
  Alert,
  Box,
  Button,
  Card,
  Group,
  NativeSelect,
  SimpleGrid,
  Stack,
  Text,
} from '@mantine/core'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Page } from '@/components/page'
import { Section } from '@/components/section'
import { get, post } from '@/lib/api'
import { useTexts } from '@/lib/i18n'
import { useLive } from '@/lib/use-live'
import { usePharmacies } from '@/lib/use-pharmacies'

import { QrCode } from './qr-code'

import type { ReactNode } from 'react'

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
    <Page title={t('demo.title')} connected={connected} wide>
      <Group>
        <Button variant="default" loading={reset.isPending} onClick={() => reset.mutate()}>
          {t('demo.reset')}
        </Button>
      </Group>
      <ErrorNotice error={reset.error ?? pharmacies.error} />
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
        {screens.map(({ path, name }) => (
          <Card key={path} withBorder padding={0}>
            <Box component="iframe" src={path} title={name} h={680} w="100%" bd={0} />
          </Card>
        ))}
      </SimpleGrid>
      <PhoneCodes screens={screens} />
    </Page>
  )
}

interface PhoneCodesProps {
  readonly screens: readonly { readonly path: string; readonly name: string }[]
}

function PhoneCodes({ screens }: PhoneCodesProps): ReactNode {
  const { t } = useTexts()
  const network = useQuery({
    queryKey: ['demo', 'addresses'],
    queryFn: async () => get('/v1/demo/addresses', demoAddresses),
  })
  const [chosen, setChosen] = useState<string>()
  if (!network.data) return null
  const { addresses } = network.data
  const address = addresses.find((each) => each === chosen) ?? addresses[0]
  if (!address) return <Alert color="orange">{t('demo.noNetwork')}</Alert>
  return (
    <Section title={t('demo.phones')}>
      {addresses.length > 1 ? (
        <NativeSelect
          label={t('demo.address')}
          value={address}
          data={addresses}
          onChange={(event) => setChosen(event.currentTarget.value)}
          maw={320}
        />
      ) : null}
      <Group gap="xl">
        {screens.map(({ path, name }) => (
          <Stack key={path} gap={4} align="center">
            <QrCode text={address + path} label={name} />
            <Text fw={600}>{name}</Text>
            <Text size="sm" c="gray.7" dir="ltr">
              {address.replace('http://', '') + path}
            </Text>
          </Stack>
        ))}
      </Group>
    </Section>
  )
}
