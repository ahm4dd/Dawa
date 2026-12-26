import { isDemo } from '@/lib/demo-actor'
import { useTexts } from '@/lib/i18n'

import { Icon } from './icon'
import { Lens } from './lens'
import { Stays } from './stays'

import type { ReactNode } from 'react'

interface FrameProps {
  /** Left out where the page itself needs no live updates. */
  readonly connected?: boolean
  /** How the page uses a wide screen. */
  readonly layout?: 'phone' | 'work' | 'wide'
  readonly children: ReactNode
}

/** Around every page: the notice that nothing here is real, and the state of the connection. */
export function Frame({ connected = true, layout = 'phone', children }: FrameProps): ReactNode {
  const { t } = useTexts()
  return (
    <div className="frame" data-layout={layout}>
      <p className="demo-notice">{t(isDemo() ? 'app.demo' : 'app.test')}</p>
      <Stays>
        {connected ? null : (
          <div className="glass toast">
            <Lens />
            <Icon name="warning" size={20} />
            <span role="status">{t('live.lost')}</span>
          </div>
        )}
      </Stays>
      {children}
    </div>
  )
}
