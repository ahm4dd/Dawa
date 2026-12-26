import { Button } from '@mantine/core'

import { useTexts } from '@/lib/i18n'

import { ErrorNotice } from './error-notice'
import { Sheet } from './sheet'

import type { ReactNode } from 'react'

interface ConfirmSheetProps {
  readonly title: string
  /** What will happen. */
  readonly text: string
  readonly yes: string
  readonly opened: boolean
  readonly busy: boolean
  readonly error: Error | null
  readonly onYes: () => void
  readonly onClose: () => void
}

/** Asks before something that cannot be undone (NFR-USE-06). */
export function ConfirmSheet({
  title,
  text,
  yes,
  opened,
  busy,
  error,
  onYes,
  onClose,
}: ConfirmSheetProps): ReactNode {
  const { t } = useTexts()
  return (
    <Sheet title={title} opened={opened} onClose={onClose}>
      <div className="pickup">
        <p>{text}</p>
        <ErrorNotice error={error} />
        <Button size="lg" className="danger" loading={busy} onClick={onYes}>
          {yes}
        </Button>
        <Button size="lg" variant="default" data-autofocus onClick={onClose}>
          {t('patient.keep')}
        </Button>
      </div>
    </Sheet>
  )
}
