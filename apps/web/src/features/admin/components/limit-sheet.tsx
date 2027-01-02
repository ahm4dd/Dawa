import { LONGEST_REASON } from '@dawa/contracts'
import { Button, Textarea, TextInput } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Notice } from '@/components/notice'
import { Sheet } from '@/components/sheet'
import { useLimitTexts } from '@/features/admin/hooks/use-limit-texts'
import { useChangeLimit } from '@/features/admin/hooks/use-limits'
import { DELETES_WHEN_LOWER, typedNumber } from '@/features/admin/lib/limits'
import { useLast } from '@/hooks/use-last'
import { ApiError } from '@/lib/api'
import { useTexts } from '@/lib/i18n'

import type { Parameter } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface LimitSheetProps {
  readonly limit: Parameter | undefined
  /** The newest one that the page knows. */
  readonly version: number
  readonly onClose: () => void
}

/** Changes one limit, with the reason (FR-ADM-020, FR-ADM-022). */
export function LimitSheet({ limit, version, onClose }: LimitSheetProps): ReactNode {
  const { name } = useLimitTexts()
  // While the sheet leaves, it still says which one it was.
  const shown = useLast(limit)
  return (
    <Sheet title={shown ? name(shown.id) : ''} opened={limit !== undefined} onClose={onClose}>
      {shown ? <LimitForm key={shown.id} limit={shown} version={version} onDone={onClose} /> : null}
    </Sheet>
  )
}

interface LimitFormProps {
  readonly limit: Parameter
  readonly version: number
  readonly onDone: () => void
}

function LimitForm({ limit, version, onDone }: LimitFormProps): ReactNode {
  const { t } = useTexts()
  const { amount } = useLimitTexts()
  const { id, least, most, unit, isLive } = limit
  const change = useChangeLimit()
  const [text, setText] = useState(String(limit.value))
  const [reason, setReason] = useState('')
  /**
   * The version when the form was opened. The page asks for newer ones by itself, and the form must
   * not follow: then the change of somebody else would be undone without a word. Only after a
   * refusal, which says so, the newest counts.
   */
  const [seen, setSeen] = useState(version)
  const { error, variables } = change
  const isRefused = error instanceof ApiError && error.code === 'wrong-state'
  if (isRefused && variables?.version === seen && version > seen) setSeen(version)
  const value = typedNumber(text)
  const isPossible = value !== null && value >= least && value <= most
  const deletes = DELETES_WHEN_LOWER.has(id) && isPossible && value < limit.value
  const range = t('limits.range', { least: amount(least, unit), most: amount(most, unit) })
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        if (isPossible) change.mutate({ id, value, reason, version: seen }, { onSuccess: onDone })
      }}
    >
      <p className="limit">
        {t('limits.now')}
        <strong>{amount(limit.value, unit)}</strong>
      </p>
      <p className="soft">{t(isLive ? 'limits.live' : 'limits.later')}</p>
      <TextInput
        size="lg"
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        classNames={{ input: 'field', label: 'field__label' }}
        label={t('limits.value')}
        description={isPossible ? range : null}
        error={isPossible ? null : range}
        value={text}
        onChange={({ currentTarget }) => setText(currentTarget.value)}
      />
      <Textarea
        size="lg"
        autosize
        minRows={2}
        maxRows={5}
        maxLength={LONGEST_REASON}
        classNames={{ input: 'field', label: 'field__label' }}
        label={t('limits.reason')}
        description={t('limits.reasonHint')}
        value={reason}
        onChange={({ currentTarget }) => setReason(currentTarget.value)}
      />
      {deletes ? <Notice kind="problem">{t('limits.deletes')}</Notice> : null}
      <ErrorNotice error={error} />
      <Button
        size="lg"
        type="submit"
        className={deletes ? 'danger' : ''}
        loading={change.isPending}
        disabled={!isPossible || value === limit.value || reason.trim().length < 3}
      >
        {t('limits.save')}
      </Button>
    </form>
  )
}
