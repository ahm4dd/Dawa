import { languageNames, languages } from '@dawa/i18n'
import { Alert, Box, Container, Group, NativeSelect, Stack, Text, Title } from '@mantine/core'

import { useTexts } from '@/lib/i18n'

import type { Language } from '@dawa/i18n'
import type { ReactNode } from 'react'

interface PageProps {
  readonly title: string
  readonly connected: boolean
  readonly wide?: boolean
  readonly children: ReactNode
}

/** The frame of every page: demo notice, title, language and connection state. */
export function Page({ title, connected, wide = false, children }: PageProps): ReactNode {
  const { t, language, setLanguage } = useTexts()
  return (
    <>
      <Box bg="yellow.1" c="dark.8" py={4} px="md" ta="center">
        <Text size="sm" fw={600}>
          {t('app.demo')}
        </Text>
      </Box>
      <Container {...(wide ? { fluid: true } : { size: 'xs' })} py="md" component="main">
        <Stack gap="lg">
          <Group justify="space-between" wrap="nowrap">
            <Title order={1} size="h4">
              {title}
            </Title>
            <NativeSelect
              aria-label={t('app.language')}
              value={language}
              onChange={(event) => setLanguage(event.currentTarget.value as Language)}
              data={languages.map((value) => ({ value, label: languageNames[value] }))}
            />
          </Group>
          {connected ? null : (
            <Alert color="orange" role="status">
              {t('live.lost')}
            </Alert>
          )}
          {children}
        </Stack>
      </Container>
    </>
  )
}
