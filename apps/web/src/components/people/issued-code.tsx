import { Button } from '@mantine/core'
import { useState } from 'react'

import { Notice } from '@/components/notice'
import { QrCode } from '@/components/qr-code'
import { Sheet } from '@/components/sheet'
import { useLast } from '@/hooks/use-last'
import { dayAndTime } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { IssuedInvitation } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface IssuedCodeProps {
  readonly invitation: IssuedInvitation | undefined
  readonly onClose: () => void
}

/** The only time that anybody sees this code: the server keeps just its fingerprint. */
export function IssuedCode({ invitation, onClose }: IssuedCodeProps): ReactNode {
  const { t } = useTexts()
  const [copied, setCopied] = useState<string>()
  const shown = useLast(invitation)
  return (
    <Sheet title={t('invite.ready')} opened={invitation !== undefined} onClose={onClose}>
      {shown ? (
        <div className="pickup issued">
          <QrCode text={shown.link} label={t('join.code')} />
          <strong className="issued__code" dir="ltr">
            {shown.code}
          </strong>
          <p>{t('invite.once', { date: dayAndTime(shown.expiresAt) })}</p>
          <Notice>{t('invite.give')}</Notice>
          <Button
            size="lg"
            variant="default"
            onClick={() => {
              void (async () => {
                await navigator.clipboard.writeText(shown.link)
                setCopied(shown.id)
              })()
            }}
          >
            {t(copied === shown.id ? 'invite.copied' : 'invite.copy')}
          </Button>
          <Button size="lg" onClick={onClose}>
            {t('invite.done')}
          </Button>
        </div>
      ) : null}
    </Sheet>
  )
}
