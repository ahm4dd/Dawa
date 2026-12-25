import { Button, Stack, Text } from '@mantine/core'
import { Link } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Page } from '@/components/page'
import { useTexts } from '@/lib/i18n'
import { useLive } from '@/lib/use-live'
import { usePharmacies } from '@/lib/use-pharmacies'

import type { ReactNode } from 'react'

export function StartPage(): ReactNode {
  const { t } = useTexts()
  const { connected } = useLive('/v1/streams/public')
  const pharmacies = usePharmacies()
  return (
    <Page title={t('app.name')} connected={connected}>
      <Text>{t('start.choose')}</Text>
      <Stack gap="sm">
        <Button size="lg" renderRoot={(props) => <Link to="/patient" {...props} />}>
          {t('start.patient')}
        </Button>
        {pharmacies.data?.map(({ id, number }) => (
          <Button
            key={id}
            size="lg"
            variant="light"
            renderRoot={(props) => (
              <Link to="/pharmacy/$number" params={{ number: String(number) }} {...props} />
            )}
          >
            {t('pharmacy.name', { number })}
          </Button>
        ))}
        <Button size="lg" variant="default" renderRoot={(props) => <Link to="/demo" {...props} />}>
          {t('start.demo')}
        </Button>
      </Stack>
      <ErrorNotice error={pharmacies.error} />
    </Page>
  )
}
