import { Link } from '@tanstack/react-router'

import { Icon } from '@/components/icon'
import { shownOf } from '@/components/line-name'
import { ShortNames } from '@/components/medicine-list'
import { MedicinePicture } from '@/components/medicine-picture'
import { TimeLeft } from '@/components/time-left'
import { useTexts } from '@/lib/i18n'

import type { Running } from '@/features/patient/lib/running'
import type { ReactNode } from 'react'

/** What the patient has to do or waits for, how long it is possible, and the code if there is one. */
export function RunningEntry({ running }: { readonly running: Running }): ReactNode {
  const { t } = useTexts()
  const { activity, step, text, lines, until, code, canChoose } = running
  const medicines = lines.map((line) => shownOf(line, t))
  const [first] = medicines
  return (
    <Link
      className="row row--tall"
      to="/patient/activity/$requestId"
      params={{ requestId: activity.request.id }}
      state={{ cameFrom: '/patient' }}
    >
      <span className="named">
        {first ? <MedicinePicture medicine={first} size={52} /> : null}
        <span className="named__text">
          <strong>
            <ShortNames medicines={medicines} />
          </strong>
          <span className="entry__status" data-step={step}>
            {text}
          </span>
          {until ? (
            // Or a screen reader would say it every minute.
            <span aria-live="off">
              <TimeLeft until={until} />
            </span>
          ) : null}
        </span>
        <Icon name="next" size={20} />
      </span>
      {code ? (
        <span className="now__code">
          <span>{t('patient.code')}</span>
          <bdi>{code}</bdi>
        </span>
      ) : null}
      {canChoose ? <span className="now__go">{t('patient.choosePharmacy')}</span> : null}
    </Link>
  )
}
