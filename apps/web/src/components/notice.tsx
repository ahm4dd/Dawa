import { Icon } from './icon'

import type { ReactNode } from 'react'

interface NoticeProps {
  /** `none` inside a place that is already read out. */
  readonly role?: 'status' | 'alert' | 'none'
  /** The sign keeps the meaning clear without the colour. */
  readonly kind?: 'plain' | 'good' | 'problem'
  readonly children: ReactNode
}

export function Notice({ role = 'status', kind = 'plain', children }: NoticeProps): ReactNode {
  return (
    <div className="notice enter" data-kind={kind}>
      {kind === 'plain' ? null : <Icon name={kind === 'good' ? 'check' : 'warning'} />}
      <p role={role}>{children}</p>
    </div>
  )
}
