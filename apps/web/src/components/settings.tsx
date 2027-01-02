import { SegmentedControl, Switch, useMantineColorScheme } from '@mantine/core'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { useCalm } from '@/hooks/use-calm'
import { isDemo } from '@/lib/demo-actor'
import { useTexts } from '@/lib/i18n'

import { AccountSettings } from './account/account-settings'
import { Icon } from './icon'
import { InstallRow } from './install-row'
import { LanguageMenu } from './language-menu'
import { Sheet } from './sheet'
import { SoundSwitch } from './sound-switch'

import type { MessageKey } from '@dawa/i18n'
import type { MantineColorScheme } from '@mantine/core'
import type { ReactNode } from 'react'

interface SettingsProps {
  readonly steps?: readonly MessageKey[]
  /** When this role hears something. */
  readonly soundHint?: MessageKey
}

/** The settings that every role has: of this device, and of the account. */
export function Settings({ steps, soundHint }: SettingsProps): ReactNode {
  const { t } = useTexts()
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  const [calm, setCalm] = useCalm()
  const [isHowOpen, setIsHowOpen] = useState(false)
  return (
    <>
      <div className="rows">
        <div className="row">
          <span className="row__label">{t('app.language')}</span>
          <LanguageMenu />
        </div>
        <div className="row row--tall">
          <span className="row__label">{t('settings.appearance')}</span>
          <SegmentedControl
            fullWidth
            radius="xl"
            aria-label={t('settings.appearance')}
            classNames={{ root: 'segments', indicator: 'segments__drop', label: 'segments__label' }}
            transitionDuration={420}
            transitionTimingFunction="var(--spring)"
            value={colorScheme}
            onChange={(value) => setColorScheme(value as MantineColorScheme)}
            data={(['auto', 'light', 'dark'] as const).map((value) => ({
              value,
              label: t(`settings.${value}`),
            }))}
          />
        </div>
        {soundHint ? <SoundSwitch hint={soundHint} /> : null}
        <Switch
          className="row"
          labelPosition="left"
          size="lg"
          color="var(--accent)"
          label={t('settings.calm')}
          description={t('settings.calmHint')}
          checked={calm}
          onChange={({ currentTarget }) => setCalm(currentTarget.checked)}
          classNames={{ body: 'switch', labelWrapper: 'switch__text', label: 'row__label' }}
        />
      </div>
      <div className="rows">
        <InstallRow />
        {steps ? (
          <button type="button" className="row" onClick={() => setIsHowOpen(true)}>
            <span className="row__label">{t('settings.how')}</span>
            <Icon name="next" size={20} />
          </button>
        ) : null}
        {isDemo() ? (
          <Link to="/" className="row">
            <span className="row__label">{t('settings.role')}</span>
            <Icon name="next" size={20} />
          </Link>
        ) : null}
        <Link to="/sources" className="row">
          <span className="row__label">{t('sources.title')}</span>
          <Icon name="next" size={20} />
        </Link>
      </div>
      {isDemo() ? null : <AccountSettings />}
      <Sheet title={t('settings.how')} opened={isHowOpen} onClose={() => setIsHowOpen(false)}>
        <ol className="steps">
          {steps?.map((step) => (
            <li key={step}>{t(step)}</li>
          ))}
        </ol>
      </Sheet>
    </>
  )
}
