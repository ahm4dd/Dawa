import { Button } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { InstallRow } from '@/components/install-row'
import { Notice } from '@/components/notice'
import { useSwitchOnAlerts, useTestAlert } from '@/features/pharmacy/hooks/use-alert-devices'
import { pushAbility } from '@/features/pharmacy/lib/push'
import { useTexts } from '@/lib/i18n'

import type { PushAbility } from '@/features/pharmacy/lib/push'
import type { AlertDevice, AlertTest } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

const CANNOT = {
  'blocked': 'push.blocked',
  'install-first': 'push.apple',
  'unsupported': 'push.unsupported',
} as const satisfies Record<Exclude<PushAbility, 'possible'>, MessageKey>

const TESTS = {
  waiting: ['plain', 'push.waiting'],
  arrived: ['good', 'push.arrived'],
  failed: ['problem', 'push.failed'],
  silent: ['problem', 'push.silent'],
} as const satisfies Record<AlertTest, readonly [string, MessageKey]>

interface AlertsHereProps {
  readonly serverKey: string | null
  readonly here: AlertDevice | undefined
}

/** Whether this browser gets alerts, and the one next step (FR-NOT-014). */
export function AlertsHere({ serverKey, here }: AlertsHereProps): ReactNode {
  const { t } = useTexts()
  const ability = pushAbility()
  if (serverKey === null) return <Notice>{t('push.none')}</Notice>
  if (ability !== 'possible') {
    return (
      <>
        <Notice kind="problem">{t(CANNOT[ability])}</Notice>
        {ability === 'install-first' ? (
          <div className="rows">
            <InstallRow />
          </div>
        ) : null}
      </>
    )
  }
  return here?.works ? <AlertsOn device={here} /> : <AlertsOff serverKey={serverKey} here={here} />
}

function AlertsOff({
  serverKey,
  here,
}: {
  readonly serverKey: string
  readonly here: AlertDevice | undefined
}): ReactNode {
  const { t } = useTexts()
  const switchOn = useSwitchOnAlerts()
  return (
    <>
      <Notice kind={here ? 'problem' : 'plain'}>{t(here ? 'push.broken' : 'push.off')}</Notice>
      <ErrorNotice error={switchOn.error} />
      <Button
        size="lg"
        loading={switchOn.isPending}
        onClick={() => switchOn.mutate({ serverKey, broken: here })}
      >
        {t('push.switchOn')}
      </Button>
    </>
  )
}

function AlertsOn({ device: { id, test } }: { readonly device: AlertDevice }): ReactNode {
  const { t } = useTexts()
  const again = useTestAlert()
  const [kind, text] = TESTS[test ?? 'silent']
  return (
    <>
      <Notice kind={kind}>{t(text)}</Notice>
      <ErrorNotice error={again.error} />
      <Button
        size="lg"
        variant="default"
        loading={again.isPending}
        disabled={test === 'waiting'}
        onClick={() => again.mutate(id)}
      >
        {t('push.test')}
      </Button>
    </>
  )
}
