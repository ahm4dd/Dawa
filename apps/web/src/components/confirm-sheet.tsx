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
  /** When only a new question helps. */
  readonly disabled?: boolean
  readonly error: Error | null
  readonly onYes: () => void
  readonly onClose: () => void
}

/** Asks before something that cannot be undone (NFR-USE-06). */
export function ConfirmSheet({ title, opened, ...question }: ConfirmSheetProps): ReactNode {
  return (
    <Sheet title={title} opened={opened} onClose={question.onClose}>
      <Question {...question} />
    </Sheet>
  )
}

/** The question alone, for a sheet that is already open. */
export function Question({
  text,
  yes,
  busy,
  disabled = false,
  error,
  onYes,
  onClose,
}: Omit<ConfirmSheetProps, 'title' | 'opened'>): ReactNode {
  const { t } = useTexts()
  return (
    <div className="pickup">
      <p>{text}</p>
      <ErrorNotice error={error} />
      <Button size="lg" className="danger" loading={busy} disabled={disabled} onClick={onYes}>
        {yes}
      </Button>
      <Button size="lg" variant="default" data-autofocus onClick={onClose}>
        {t('patient.keep')}
      </Button>
    </div>
  )
}
