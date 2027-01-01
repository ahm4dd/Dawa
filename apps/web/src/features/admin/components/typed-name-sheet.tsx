import { Button, TextInput } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Sheet } from '@/components/sheet'
import { useBlockName, useCheckName } from '@/features/admin/hooks/use-typed-names'
import { useLast } from '@/hooks/use-last'
import { useTexts } from '@/lib/i18n'

import type { TypedNameToCheck } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface TypedNameSheetProps {
  readonly typed: TypedNameToCheck | undefined
  readonly onClose: () => void
}

/** What to do with one typed name: block it, or nothing (FR-CAT-021). */
export function TypedNameSheet({ typed, onClose }: TypedNameSheetProps): ReactNode {
  const { t } = useTexts()
  const shown = useLast(typed)
  return (
    <Sheet title={t('names.decide')} opened={typed !== undefined} onClose={onClose}>
      {shown ? <TypedNameForm key={shown.key} typed={shown} onDone={onClose} /> : null}
    </Sheet>
  )
}

interface TypedNameFormProps {
  readonly typed: TypedNameToCheck
  readonly onDone: () => void
}

function TypedNameForm({ typed, onDone }: TypedNameFormProps): ReactNode {
  const { t } = useTexts()
  const block = useBlockName()
  const check = useCheckName()
  const [name, setName] = useState(typed.name)
  const isBusy = block.isPending || check.isPending
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        check.reset()
        block.mutate(name, { onSuccess: onDone })
      }}
    >
      <TypedNameText typed={typed} />
      {/* Not green: a name that a pharmacy has reported must not be tapped away by habit. */}
      <Button
        size="lg"
        variant="default"
        loading={check.isPending}
        disabled={isBusy}
        onClick={() => {
          block.reset()
          check.mutate(typed.key, { onSuccess: onDone })
        }}
      >
        {t('names.fine')}
      </Button>
      <TextInput
        size="lg"
        autoComplete="off"
        maxLength={80}
        classNames={{ input: 'field', label: 'field__label' }}
        label={t('names.toBlock')}
        description={t('names.toBlockHint')}
        value={name}
        onChange={({ currentTarget }) => setName(currentTarget.value)}
      />
      <ErrorNotice error={block.error ?? check.error} />
      <Button
        size="lg"
        type="submit"
        className="danger"
        loading={block.isPending}
        disabled={isBusy || name.trim().length < 3}
      >
        {t('names.block')}
      </Button>
    </form>
  )
}

/** As it was typed, in its own direction. */
export function TypedNameText({ typed }: { readonly typed: TypedNameToCheck }): ReactNode {
  const { t } = useTexts()
  const more = [typed.strength, typed.form].filter((each) => each !== null)
  return (
    <span className="row__label limit">
      <bdi className="change__reason">{typed.name}</bdi>
      {more.length > 0 ? (
        <small>
          <bdi>{more.join(' · ')}</bdi>
        </small>
      ) : null}
      <small>{t('names.times', { count: typed.times })}</small>
      {typed.isReported ? <b>{t('names.reported')}</b> : null}
    </span>
  )
}
