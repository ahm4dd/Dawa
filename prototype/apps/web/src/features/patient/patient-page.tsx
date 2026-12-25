import { Loader } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Page } from '@/components/page'
import { useTexts } from '@/lib/i18n'
import { useLive } from '@/lib/use-live'

import { AskForm } from './ask-form'
import { RequestStatus } from './request-status'
import { patientStream, useOwnActivity } from './use-patient'

import type { ReactNode } from 'react'

export function PatientPage(): ReactNode {
  const { t } = useTexts()
  const { connected, round } = useLive(patientStream)
  return (
    <Page title={t('patient.title')} connected={connected}>
      <CurrentStep key={round} />
    </Page>
  )
}

/** Shows the newest request, or the form if there is none or the patient wants another. */
function CurrentStep(): ReactNode {
  const { t } = useTexts()
  const activity = useOwnActivity()
  const [finished, setFinished] = useState<string>()

  if (activity.error) return <ErrorNotice error={activity.error} />
  if (!activity.data) return <Loader aria-label={t('app.loading')} />

  const { requests, reservations } = activity.data
  const [newest] = requests
  if (!newest || newest.id === finished) return <AskForm onAsked={() => window.scrollTo(0, 0)} />
  return (
    <RequestStatus
      request={newest}
      reservation={reservations.find(({ requestId }) => requestId === newest.id)}
      onAskAgain={() => setFinished(newest.id)}
    />
  )
}
