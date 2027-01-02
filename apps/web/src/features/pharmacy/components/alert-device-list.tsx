import { useState } from 'react'

import { ConfirmSheet } from '@/components/confirm-sheet'
import { Icon } from '@/components/icon'
import { Section } from '@/components/section'
import { When } from '@/components/when'
import { useRemoveAlertDevice } from '@/features/pharmacy/hooks/use-alert-devices'
import { useTexts } from '@/lib/i18n'

import type { AlertDevice } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface AlertDeviceListProps {
  readonly devices: readonly AlertDevice[]
  readonly hereId: string | undefined
}

/** All devices of the person, so that an old or lost one can be taken away from here. */
export function AlertDeviceList({ devices, hereId }: AlertDeviceListProps): ReactNode {
  const { t } = useTexts()
  const remove = useRemoveAlertDevice()
  const [asked, setAsked] = useState<AlertDevice>()
  const nameOf = ({ device }: AlertDevice): string => device ?? t('account.unknownDevice')
  return (
    <>
      <Section title={t('push.devices')}>
        <ul className="rows">
          {devices.map((each) => (
            <li key={each.id} className="row">
              <span className="row__label">
                <bdi>{nameOf(each)}</bdi>
                {each.id === hereId ? <small>{t('account.thisDevice')}</small> : null}
                <small>
                  <LastAlert device={each} />
                </small>
              </span>
              <button
                type="button"
                className="round round--plain"
                aria-label={`${t('push.remove')}: ${nameOf(each)}`}
                onClick={() => {
                  remove.reset()
                  setAsked(each)
                }}
              >
                <Icon name="close" size={20} />
              </button>
            </li>
          ))}
        </ul>
      </Section>
      <ConfirmSheet
        title={t('push.remove')}
        text={t('push.removeText')}
        yes={t('push.remove')}
        opened={asked !== undefined}
        busy={remove.isPending}
        error={remove.error}
        onYes={() => {
          if (asked) remove.mutate(asked, { onSuccess: () => setAsked(undefined) })
        }}
        onClose={() => setAsked(undefined)}
      />
    </>
  )
}

function LastAlert({ device }: { readonly device: AlertDevice }): ReactNode {
  const { t } = useTexts()
  if (!device.works) return t('push.brokenShort')
  if (!device.lastArrivedAt) return t('push.neverArrived')
  return (
    <>
      {t('push.lastArrived')}: <When at={device.lastArrivedAt} />
      {device.isProven ? null : <strong> {t('push.quiet')}</strong>}
    </>
  )
}
