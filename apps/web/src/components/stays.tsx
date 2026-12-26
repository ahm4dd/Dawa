import { useState } from 'react'

import type { ReactNode } from 'react'

/** Keeps what was inside until it has moved away, so that nothing vanishes at once. */
export function Stays({ children }: { readonly children: ReactNode }): ReactNode {
  const [kept, setKept] = useState(children)
  if (children && children !== kept) setKept(children)
  const isShown = Boolean(children)
  return (
    <div data-shown={isShown} inert={!isShown}>
      {children ?? kept}
    </div>
  )
}
