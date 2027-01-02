import { TextInput } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'

import { countText, TYPING_MS, useMedicines } from '@/hooks/use-medicines'
import { useTexts } from '@/lib/i18n'

import { ErrorNotice } from './error-notice'
import { Icon } from './icon'
import { MedicinePicture } from './medicine-picture'

import type { ReactNode } from 'react'

/** Looks for a medicine inside a sheet. Its strengths and forms come afterwards. */
export function MedicineSearch({ onFound }: { readonly onFound: (id: string) => void }): ReactNode {
  const { t } = useTexts()
  const [text, setText] = useState('')
  const [asked] = useDebouncedValue(text.trim(), TYPING_MS)
  const { data, error, isPlaceholderData } = useMedicines(asked, 'all')
  const isOld = isPlaceholderData || asked !== text.trim()
  const { medicines = [], isControlled = false } = asked === '' ? {} : (data ?? {})
  return (
    <>
      <TextInput
        size="lg"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        dir={text ? 'auto' : undefined}
        classNames={{ input: 'field', label: 'field__label' }}
        label={t('find.search')}
        value={text}
        onChange={({ currentTarget }) => setText(currentTarget.value)}
      />
      <ErrorNotice error={error} />
      <p className="soft" role="status">
        {asked === '' || isOld
          ? null
          : isControlled
            ? t('staff.controlled')
            : t(countText(data?.total ?? 0, medicines.length), {
                count: data?.total ?? 0,
                shown: medicines.length,
              })}
      </p>
      {medicines.length > 0 && !isControlled ? (
        <div className="rows" aria-busy={isOld}>
          {medicines.map(({ id, title, brand, form, strength, name }) => (
            <button
              key={`${id} ${brand}`}
              type="button"
              className="row"
              onClick={() => onFound(id)}
            >
              <MedicinePicture medicine={{ name: title, form }} size={38} />
              <span className="named__text">
                <strong>
                  <bdi>{brand ?? title}</bdi>
                </strong>
                <span className="soft">
                  <bdi>{brand ? title : strength || name}</bdi>
                </span>
              </span>
              <Icon name="next" size={20} />
            </button>
          ))}
        </div>
      ) : null}
    </>
  )
}
