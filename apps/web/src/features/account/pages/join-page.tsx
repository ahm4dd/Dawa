import { DOCUMENTS } from '@dawa/contracts'
import { Button, Checkbox, TextInput } from '@mantine/core'
import { useEffect, useState } from 'react'

import { Documents } from '@/components/account/documents'
import { ErrorNotice } from '@/components/error-notice'
import { Frame } from '@/components/frame'
import { LanguageMenu } from '@/components/language-menu'
import { Notice } from '@/components/notice'
import { Page } from '@/components/page'
import { useJoin, useOffer } from '@/hooks/use-account'
import { useTexts } from '@/lib/i18n'
import { useSession } from '@/lib/session'

import type { InvitationOffer } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** Without spaces and hyphens. */
const LENGTH = 12
const bare = (code: string): string => code.replaceAll(/[\s\-–—]/gu, '')

/**
 * The code comes with the link, after the `#`, which a browser never sends anywhere. It is taken
 * out of the address at once, so that it does not stay in the history.
 */
function takeCode(): string {
  const code = decodeURIComponent(location.hash.slice(1))
  if (code) history.replaceState(history.state, '', location.pathname)
  return code
}
const given = takeCode()

/** From the code to the first own key (FR-ACC-008, FR-ACC-009, FR-ACC-025). */
export function JoinPage(): ReactNode {
  const { t } = useTexts()
  const person = useSession().data?.person
  const offer = useOffer()
  const { mutate: lookUp } = offer
  const [code, setCode] = useState(given)
  useEffect(() => {
    if (given) lookUp(given)
  }, [lookUp])
  return (
    <Frame>
      <Page title={t('join.title')} back="/" aside={<LanguageMenu />}>
        {person ? <Notice>{t('join.signedIn')}</Notice> : null}
        {offer.data ? (
          <Accept code={code} offer={offer.data} />
        ) : (
          <form
            className="card"
            onSubmit={(event) => {
              event.preventDefault()
              lookUp(code)
            }}
          >
            <TextInput
              size="lg"
              dir="ltr"
              classNames={{ input: 'field field--code', label: 'field__label' }}
              label={t('join.code')}
              description={t('join.codeHint')}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={40}
              placeholder="ABCD-EFGH-JKMN"
              value={code}
              onChange={({ currentTarget }) => setCode(currentTarget.value.toUpperCase())}
            />
            <ErrorNotice error={offer.error} />
            <Button
              size="lg"
              type="submit"
              loading={offer.isPending}
              disabled={bare(code).length < LENGTH}
            >
              {t('join.check')}
            </Button>
          </form>
        )}
      </Page>
    </Frame>
  )
}

interface AcceptProps {
  readonly code: string
  readonly offer: InvitationOffer
}

function Accept({ code, offer }: AcceptProps): ReactNode {
  const { t } = useTexts()
  const { kind, name, role, pharmacyNumber, newDevice } = offer
  const join = useJoin()
  const [isAdult, setIsAdult] = useState(false)
  const [isAccepted, setIsAccepted] = useState(false)
  const needsAge = kind === 'patient'
  const as = t('join.as', { role: t(role ? `account.role.${role}` : `account.kind.${kind}`) })
  const place = pharmacyNumber && t('pharmacy.name', { number: pharmacyNumber })
  return (
    <>
      <section className="card">
        <div>
          {name ? (
            <strong className="card__title">
              <bdi>{name}</bdi>
            </strong>
          ) : null}
          <p>{newDevice ? t('join.newDevice', { name: name ?? '' }) : as}</p>
          {place ? <p className="soft">{place}</p> : null}
        </div>
      </section>
      <Documents />
      <form
        className="card"
        onSubmit={(event) => {
          event.preventDefault()
          join.mutate({ code, isAdult, accepted: { ...DOCUMENTS } })
        }}
      >
        {needsAge ? (
          <Checkbox
            size="lg"
            color="var(--accent)"
            iconColor="var(--on-accent)"
            label={t('join.adult')}
            checked={isAdult}
            onChange={({ currentTarget }) => setIsAdult(currentTarget.checked)}
          />
        ) : null}
        <Checkbox
          size="lg"
          color="var(--accent)"
          iconColor="var(--on-accent)"
          label={t('join.accept')}
          checked={isAccepted}
          onChange={({ currentTarget }) => setIsAccepted(currentTarget.checked)}
        />
        <p className="soft">{t('join.key')}</p>
        <ErrorNotice error={join.error} />
        <Button
          size="lg"
          type="submit"
          loading={join.isPending}
          disabled={!isAccepted || (needsAge && !isAdult)}
        >
          {t('join.finish')}
        </Button>
      </form>
    </>
  )
}
