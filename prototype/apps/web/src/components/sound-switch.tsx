import { Switch } from '@mantine/core'

import { useTexts } from '@/lib/i18n'
import { allowSound, play, useIsSoundAllowed, useSound } from '@/lib/sound'

import { Icon } from './icon'

import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

/** Turning the sound on plays it once, so that people know what to listen for. */
async function sample(): Promise<void> {
  await allowSound()
  play('good')
}

export function SoundSwitch({ hint }: { readonly hint: MessageKey }): ReactNode {
  const { t } = useTexts()
  const [sound, setSound] = useSound()
  return (
    <Switch
      className="row"
      labelPosition="left"
      size="lg"
      color="var(--accent)"
      label={t('sound.title')}
      description={t(hint)}
      checked={sound}
      onChange={({ currentTarget }) => {
        setSound(currentTarget.checked)
        if (currentTarget.checked) void sample()
      }}
      classNames={{ body: 'switch', labelWrapper: 'switch__text', label: 'row__label' }}
    />
  )
}

/** A page that nobody has touched is silent. A pharmacy must know that before it relies on it. */
export function SilenceNotice(): ReactNode {
  const { t } = useTexts()
  const [sound] = useSound()
  const isAllowed = useIsSoundAllowed()
  if (!sound || isAllowed) return null
  return (
    <div className="notice notice--pause enter">
      <Icon name="silent" />
      <p>{t('sound.blocked')}</p>
      <button type="button" className="menu__button" onClick={() => void sample()}>
        {t('sound.allow')}
      </button>
    </div>
  )
}
