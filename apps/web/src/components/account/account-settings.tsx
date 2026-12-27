import { Button } from '@mantine/core'
import { useState } from 'react'

import { ConfirmSheet } from '@/components/confirm-sheet'
import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Section } from '@/components/section'
import { When } from '@/components/when'
import {
  useAddPasskey,
  useEndPlace,
  usePasskeys,
  usePlaces,
  useRemovePasskey,
} from '@/hooks/use-account'
import { dayAndTime } from '@/lib/format'
import { useTexts } from '@/lib/i18n'
import { useSignOut } from '@/lib/session'

import { Documents } from './documents'

import type { OwnPasskey, SignInPlace } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** Where a person is signed in, with which keys, and how to end it (FR-ACC-006). */
export function AccountSettings(): ReactNode {
  const { t } = useTexts()
  const signOut = useSignOut('/end')
  const signOutAll = useSignOut('/end-everywhere')
  return (
    <>
      <Places />
      <Passkeys />
      <Documents />
      <ErrorNotice error={signOut.error ?? signOutAll.error} />
      <div className="stack">
        <Button
          size="lg"
          variant="default"
          loading={signOut.isPending}
          onClick={() => signOut.mutate()}
        >
          {t('account.signOut')}
        </Button>
        <Button
          size="lg"
          variant="default"
          loading={signOutAll.isPending}
          onClick={() => signOutAll.mutate()}
        >
          {t('account.signOutAll')}
        </Button>
      </div>
    </>
  )
}

function Places(): ReactNode {
  const { t } = useTexts()
  const places = usePlaces()
  const end = useEndPlace()
  const nameOf = ({ device }: SignInPlace): string => device ?? t('account.unknownDevice')
  return (
    <Section title={t('account.places')}>
      <ErrorNotice error={places.error ?? end.error} />
      <ul className="rows">
        {places.data?.map((place) => (
          <li key={place.id} className="row">
            <span className="row__label">
              <bdi>{nameOf(place)}</bdi>
              <small>
                {place.isThis ? t('account.thisDevice') : <When at={place.lastActiveAt} />}
              </small>
            </span>
            {place.isThis ? null : (
              <button
                type="button"
                className="round round--plain"
                aria-label={`${t('account.end')}: ${nameOf(place)}`}
                disabled={end.isPending}
                onClick={() => end.mutate(place.id)}
              >
                <Icon name="close" size={20} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Passkeys(): ReactNode {
  const { t } = useTexts()
  const passkeys = usePasskeys()
  const add = useAddPasskey()
  const remove = useRemovePasskey()
  const [asked, setAsked] = useState<OwnPasskey>()
  const list = passkeys.data ?? []
  const nameOf = ({ createdAt }: OwnPasskey): string =>
    t('account.key', { date: dayAndTime(createdAt) })
  return (
    <Section title={t('account.passkeys')}>
      <ErrorNotice error={passkeys.error ?? add.error} />
      <ul className="rows">
        {list.map((passkey) => (
          <li key={passkey.id} className="row">
            <span className="row__label">
              {nameOf(passkey)}
              <small>
                {passkey.lastUsedAt ? (
                  <>
                    {t('account.lastUsed')}: <When at={passkey.lastUsedAt} />
                  </>
                ) : (
                  t('account.neverUsed')
                )}
              </small>
            </span>
            {list.length > 1 ? (
              <button
                type="button"
                className="round round--plain"
                aria-label={`${t('account.removeKey')}: ${nameOf(passkey)}`}
                onClick={() => {
                  remove.reset()
                  setAsked(passkey)
                }}
              >
                <Icon name="close" size={20} />
              </button>
            ) : null}
          </li>
        ))}
        <li>
          <button
            type="button"
            className="row"
            disabled={add.isPending}
            onClick={() => add.mutate()}
          >
            <span className="row__label">
              {t('account.addKey')}
              <small>{t('account.passkeysHint')}</small>
            </span>
            <Icon name="plus" size={20} />
          </button>
        </li>
      </ul>
      <ConfirmSheet
        title={t('account.removeKey')}
        text={t('account.removeKeyText')}
        yes={t('account.removeKey')}
        opened={asked !== undefined}
        busy={remove.isPending}
        error={remove.error}
        onYes={() => {
          if (asked) remove.mutate(asked.id, { onSuccess: () => setAsked(undefined) })
        }}
        onClose={() => setAsked(undefined)}
      />
    </Section>
  )
}
