import { Button } from '@mantine/core'
import { Link, useNavigate } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Notice } from '@/components/notice'
import { useStillOffered } from '@/features/patient/hooks/use-patient'
import { useWanted, withEarlier } from '@/features/patient/lib/wanted'
import { useTexts } from '@/lib/i18n'

import type { PatientRequest } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** The same medicines in a new list, which can be changed before it is sent (FR-REQ-015). */
export function AskAgain({ lines }: { readonly lines: PatientRequest['lines'] }): ReactNode {
  const { t } = useTexts()
  const navigate = useNavigate()
  const { list, setList } = useWanted()
  const check = useStillOffered()
  const isGone =
    lines.every(({ medicine, typed }) => !medicine && !typed) ||
    (check.data !== undefined && withEarlier([], lines, check.data).list.length === 0)
  const again = (): void =>
    check.mutate(lines, {
      onSuccess: (offered) => {
        // Nothing to add, so the list would only confuse.
        if (withEarlier([], lines, offered).list.length === 0) return
        const next = withEarlier(list, lines, offered)
        setList(next.list)
        void navigate({ to: '/patient/list', state: { leftOut: next.leftOut } })
      },
    })
  return (
    <>
      <div role="status">
        {isGone ? <Notice role="none">{t('patient.sameGone')}</Notice> : null}
      </div>
      {isGone ? null : (
        <Button size="xl" loading={check.isPending} onClick={again}>
          {t('patient.sameAgain')}
        </Button>
      )}
      <ErrorNotice error={check.error} />
      <Link to="/patient/find" className="quiet-link">
        {t('patient.again')}
      </Link>
    </>
  )
}
