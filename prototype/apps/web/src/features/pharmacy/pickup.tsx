import { Alert, Button, Card, Group, Stack, Text, TextInput } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { Section } from '@/components/section'
import { useTexts } from '@/lib/i18n'

import { useCollect, useLookUp } from './use-pharmacy'

import type { ReactNode } from 'react'

/** First check the code and see the medicine, then hand it over. */
export function Pickup({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const [code, setCode] = useState('')
  const lookUp = useLookUp(pharmacyId)
  const collect = useCollect(pharmacyId)
  const found = lookUp.data

  const startOver = (): void => {
    setCode('')
    lookUp.reset()
  }

  return (
    <Section title={t('staff.pickup')}>
      {found ? (
        <Card withBorder padding="sm" bg="green.0">
          <Stack gap="sm">
            <Text fw={600} role="status">
              {t('staff.handOver')}
            </Text>
            <MedicineName medicine={found.medicine} packs={found.packs} />
            <Group grow>
              <Button
                size="md"
                color="green"
                loading={collect.isPending}
                onClick={() =>
                  collect.mutate(
                    { reservationId: found.reservationId, code },
                    { onSuccess: startOver },
                  )
                }
              >
                {t('staff.collected')}
              </Button>
              <Button size="md" variant="default" onClick={startOver}>
                {t('staff.cancel')}
              </Button>
            </Group>
          </Stack>
        </Card>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            collect.reset()
            lookUp.mutate(code)
          }}
        >
          <Group align="end" wrap="nowrap">
            <TextInput
              style={{ flex: 1 }}
              size="md"
              label={t('staff.code')}
              value={code}
              onChange={(event) => setCode(event.currentTarget.value.toUpperCase())}
              maxLength={10}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              inputMode="text"
              styles={{ input: { direction: 'ltr', letterSpacing: 4, fontFamily: 'monospace' } }}
            />
            <Button
              size="md"
              type="submit"
              disabled={code.trim() === ''}
              loading={lookUp.isPending}
            >
              {t('staff.check')}
            </Button>
          </Group>
        </form>
      )}
      <ErrorNotice error={lookUp.error ?? collect.error} />
      {collect.isSuccess && !found ? (
        <Alert color="green" role="status">
          {t('staff.done')}
        </Alert>
      ) : null}
    </Section>
  )
}
