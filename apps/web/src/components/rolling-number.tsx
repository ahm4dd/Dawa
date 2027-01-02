import type { CSSProperties, ReactNode } from 'react'

const DIGITS = '0123456789'

interface RollingNumberProps {
  readonly value: number
  /** Height of the digits in pixels. */
  readonly size?: number
}

/** A number whose digits roll to their new place. The text beside it says the same in words. */
export function RollingNumber({ value, size = 60 }: RollingNumberProps): ReactNode {
  const digits = [...String(value)]
  return (
    <span className="rolling" dir="ltr" aria-hidden="true" style={{ fontSize: size }}>
      {digits.map((digit, index) => {
        const reel: CSSProperties & Record<'--digit', string> = { '--digit': digit }
        return (
          // Counted from the end, so that the ones stay the ones when 9 becomes 10.
          // oxlint-disable-next-line react/no-array-index-key
          <span key={digits.length - index} className="rolling__digit">
            <span className="rolling__reel" style={reel}>
              {[...DIGITS].map((each) => (
                <i key={each} data-digit={each} />
              ))}
            </span>
          </span>
        )
      })}
    </span>
  )
}
