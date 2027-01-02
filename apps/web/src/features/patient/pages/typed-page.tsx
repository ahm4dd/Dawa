import { TYPED_LENGTHS } from '@dawa/contracts'
import { Button, TextInput } from '@mantine/core'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { Notice } from '@/components/notice'
import { Page } from '@/components/page'
import { Quantity } from '@/components/quantity'
import { Stepper } from '@/components/stepper'
import { AskError } from '@/features/patient/components/ask-error'
import { BEFORE_ASKING, BeforeAsking } from '@/features/patient/components/before-asking'
import { useAsk, useLimits } from '@/features/patient/hooks/use-patient'
import { useFinding } from '@/features/patient/lib/finding'
import { questionOf, useWanted, withWanted } from '@/features/patient/lib/wanted'
import { ApiError } from '@/lib/api'
import { useTexts } from '@/lib/i18n'

import type { Wanted } from '@/features/patient/lib/wanted'
import type { ReactNode, SyntheticEvent } from 'react'

const FIELDS = [
  { field: 'name', label: 'typed.name', hint: null },
  { field: 'strength', label: 'typed.strength', hint: 'typed.strengthHint' },
  { field: 'form', label: 'typed.form', hint: 'typed.formHint' },
] as const

/** For a medicine that the official list does not have. A pharmacist says what it is (FR-REQ-017). */
export function TypedPage(): ReactNode {
  const { t } = useTexts()
  const { text, change } = useFinding()
  const { list, setList } = useWanted()
  const { mostPacks, mostLines } = useLimits()
  const [typed, setTyped] = useState({
    name: text.trim().slice(0, TYPED_LENGTHS.name),
    strength: '',
    form: '',
  })
  const [wanted, setWanted] = useState(1)
  const ask = useAsk()
  const navigate = useNavigate()
  const packs = Math.min(wanted, mostPacks)
  const name = typed.name.trim()
  const isList = list.length > 0
  const isFull = list.length >= mostLines
  const line: Wanted = {
    medicine: null,
    typed: { name, strength: typed.strength.trim() || null, form: typed.form.trim() || null },
    packs,
  }
  const addToList = (): void => {
    setList(withWanted(list, line))
    change({ text: '', form: 'all' })
    void navigate({ to: isList ? '/patient/list' : '/patient/find' })
  }
  const send = (event: SyntheticEvent): void => {
    event.preventDefault()
    if (isList) return addToList()
    ask.mutate(questionOf([line]), {
      onSuccess: ({ id }) => {
        change({ text: '', form: 'all' })
        void navigate({ to: '/patient/activity/$requestId', params: { requestId: id } })
      },
    })
  }
  const isListed = ask.error instanceof ApiError && ask.error.code === 'name-listed'
  return (
    <Page title={t('typed.title')} back="/patient/find">
      <p className="soft lead">{t('typed.how')}</p>
      <form className="card typed" onSubmit={send}>
        {FIELDS.map(({ field, label, hint }) => (
          <TextInput
            key={field}
            size="lg"
            required={field === 'name'}
            withAsterisk={false}
            maxLength={TYPED_LENGTHS[field]}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            // An English name stays left-to-right on a Kurdish page.
            dir={typed[field] ? 'auto' : undefined}
            classNames={{ input: 'field', label: 'field__label' }}
            label={t(label)}
            description={hint ? t(hint) : undefined}
            value={typed[field]}
            onChange={({ currentTarget }) => setTyped({ ...typed, [field]: currentTarget.value })}
          />
        ))}
        <div className="wanted" role="group" aria-label={t('patient.packs')}>
          <span role="status">
            <Quantity packs={packs} size={34} />
          </span>
          <Stepper packs={packs} most={mostPacks} onChange={setWanted} />
        </div>
        {isList ? null : <BeforeAsking />}
        <AskError error={ask.error} />
        {isListed ? (
          <Link
            to="/patient/find"
            className="quiet-link"
            onClick={() => change({ text: name, form: 'all' })}
          >
            {t('typed.search')}
          </Link>
        ) : null}
        {isFull ? <Notice>{t('list.full', { most: mostLines })}</Notice> : null}
        <Button
          type="submit"
          size="xl"
          fullWidth
          loading={ask.isPending}
          aria-describedby={isList ? undefined : BEFORE_ASKING}
          disabled={name.length < 2 || isFull}
        >
          {t(isList ? 'list.add' : 'patient.ask')}
        </Button>
        {isList || mostLines < 2 ? null : (
          <button
            type="button"
            className="text-button"
            disabled={ask.isPending || name.length < 2}
            onClick={addToList}
          >
            {t('list.another')}
          </button>
        )}
      </form>
    </Page>
  )
}
