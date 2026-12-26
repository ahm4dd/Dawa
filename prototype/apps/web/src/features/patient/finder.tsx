import { Icon } from '@/components/icon'
import { Lens } from '@/components/lens'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

interface FinderProps {
  readonly text: string
  readonly onType: (text: string) => void
}

/** The search field. It floats, so that it is still there after scrolling. */
export function Finder({ text, onType }: FinderProps): ReactNode {
  const { t } = useTexts()
  return (
    <div className="glass finder" role="search">
      <Lens />
      <Icon name="find" size={22} />
      <input
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        // Follows what is typed: an English name stays left-to-right on a Kurdish page.
        dir={text ? 'auto' : undefined}
        aria-label={t('find.search')}
        placeholder={t('find.search')}
        value={text}
        onChange={({ currentTarget }) => onType(currentTarget.value)}
        onKeyDown={({ key, currentTarget }) => {
          if (key === 'Enter') currentTarget.blur()
        }}
      />
      {text ? (
        <button
          type="button"
          className="round round--plain"
          aria-label={t('find.clear')}
          onClick={() => onType('')}
        >
          <Icon name="close" size={18} />
        </button>
      ) : null}
    </div>
  )
}
