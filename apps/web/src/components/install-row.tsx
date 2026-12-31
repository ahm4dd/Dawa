import { useState, useSyncExternalStore } from 'react'

import { useTexts } from '@/lib/i18n'
import { askToInstall, installNow, isApplePhone, subscribe } from '@/lib/install'

import { Icon } from './icon'
import { Sheet } from './sheet'

import type { ReactNode } from 'react'

const APPLE = ['install.apple1', 'install.apple2', 'install.last'] as const
const OTHERS = ['install.other1', 'install.other2', 'install.last'] as const

/** Dawa as an app of its own. An iPhone allows alerts only then (OE-01). */
export function InstallRow(): ReactNode {
  const { t } = useTexts()
  const install = useSyncExternalStore(subscribe, installNow)
  const [isOpen, setIsOpen] = useState(false)
  if (install === 'installed') return null
  const start = (): void => {
    if (install === 'one-tap') void askToInstall()
    else setIsOpen(true)
  }
  return (
    <>
      <button type="button" className="row" onClick={start}>
        <span className="row__label">{t('install.title')}</span>
        <Icon name="next" size={20} />
      </button>
      <Sheet title={t('install.title')} opened={isOpen} onClose={() => setIsOpen(false)}>
        <ol className="steps">
          {(isApplePhone(navigator) ? APPLE : OTHERS).map((step) => (
            <li key={step}>{t(step)}</li>
          ))}
        </ol>
        <p className="soft">{t('install.missing')}</p>
      </Sheet>
    </>
  )
}
