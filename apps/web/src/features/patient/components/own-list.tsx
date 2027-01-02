import { Link } from '@tanstack/react-router'

import { Icon } from '@/components/icon'
import { shownOf } from '@/components/line-name'
import { ShortNames } from '@/components/medicine-list'
import { MedicinePicture } from '@/components/medicine-picture'
import { useWanted } from '@/features/patient/lib/wanted'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** The way back to the medicines that were chosen for the same question. */
export function OwnList(): ReactNode {
  const { t } = useTexts()
  const { list } = useWanted()
  const [first] = list
  return first ? (
    <div className="rows">
      <Link to="/patient/list" className="row">
        <MedicinePicture medicine={shownOf(first, t)} size={44} />
        <span className="named__text">
          <strong>{t('list.title')}</strong>
          <span className="soft">
            <ShortNames medicines={list.map((each) => shownOf(each, t))} />
          </span>
        </span>
        <Icon name="next" size={20} />
      </Link>
    </div>
  ) : null
}
