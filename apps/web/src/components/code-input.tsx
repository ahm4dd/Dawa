import type { ReactNode } from 'react'

export const CODE_LENGTH = 6

interface CodeInputProps {
  readonly label: string
  readonly value: string
  /** The code was wrong: the boxes shake, and the next letter starts a new code. */
  readonly wrong: boolean
  readonly busy: boolean
  /** Ready for typing as soon as it appears. */
  readonly autoFocus?: boolean
  readonly onChange: (code: string) => void
}

/** Six boxes over one real text field, so that pasting, deleting and screen readers work as usual. */
export function CodeInput({
  label,
  value,
  wrong,
  busy,
  autoFocus = false,
  onChange,
}: CodeInputProps): ReactNode {
  return (
    <div className="code" dir="ltr" data-wrong={wrong} data-busy={busy}>
      <input
        data-autofocus
        autoFocus={autoFocus}
        aria-label={label}
        value={value}
        readOnly={busy}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        inputMode="text"
        enterKeyHint="done"
        onChange={({ currentTarget }) => {
          const typed = currentTarget.value.toUpperCase().replaceAll(/[^A-Z0-9]/gu, '')
          const startsAgain = wrong && typed.length > CODE_LENGTH
          onChange((startsAgain ? typed.slice(CODE_LENGTH) : typed).slice(0, CODE_LENGTH))
        }}
        // The caret is invisible, so typing always goes on at the end.
        onSelect={({ currentTarget }) => {
          const end = currentTarget.value.length
          if (currentTarget.selectionStart !== end) currentTarget.setSelectionRange(end, end)
        }}
      />
      {Array.from({ length: CODE_LENGTH }, (_, index) => (
        // The same letter can come twice, so the place is the key.
        // oxlint-disable-next-line react/no-array-index-key
        <span key={index} aria-hidden="true" data-next={index === value.length}>
          {value[index] ? <b key={value[index]}>{value[index]}</b> : null}
        </span>
      ))}
    </div>
  )
}
