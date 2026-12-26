import type { Medicine, MedicineForm } from '@dawa/contracts'
import type { CSSProperties, ReactNode } from 'react'

/** Background, main colour and its shadow. */
const COLOURS = [
  ['#ffdcbd', '#f07a24', '#b94f0c'],
  ['#c5e3ff', '#2587e8', '#125aa6'],
  ['#ffd3e2', '#e5487f', '#a92457'],
  ['#fdeaa8', '#eeb211', '#a97700'],
  ['#d9d5ff', '#7566e6', '#483aae'],
  ['#bff0e4', '#12a68c', '#08705e'],
  ['#ffd2ca', '#ea5642', '#a82e1e'],
  ['#d5ecb4', '#6fa81d', '#476f0b'],
] as const

/** The same medicine always gets the same colour. It says nothing about the real package. */
function coloursOf(name: string): (typeof COLOURS)[number] {
  const sum = [...name].reduce(
    (total, letter) => (total * 31 + (letter.codePointAt(0) ?? 0)) % 997,
    7,
  )
  return COLOURS[sum % COLOURS.length] ?? COLOURS[0]
}

interface MedicinePictureProps {
  readonly medicine: Pick<Medicine, 'name' | 'form'>
  readonly size?: number
}

/** An invented drawing of the form, because no real package may be shown. */
export function MedicinePicture({ medicine, size = 60 }: MedicinePictureProps): ReactNode {
  const [ground, main, deep] = coloursOf(medicine.name)
  const style: CSSProperties & Record<`--${string}`, string> = {
    '--main': main,
    '--deep': deep,
    'background': ground,
    'width': size,
    'height': size,
  }
  return (
    <span className="picture" style={style} aria-hidden="true">
      <svg viewBox="0 0 100 100">{DRAWINGS[medicine.form]}</svg>
    </span>
  )
}

/** Light always comes from the top left. */
const DRAWINGS: Record<MedicineForm, ReactNode> = {
  tablet: (
    <g transform="rotate(-14 50 50)">
      <rect x="25" y="17" width="54" height="72" rx="8" className="p-deep" opacity=".28" />
      <rect x="22" y="13" width="54" height="72" rx="8" fill="#eef1f3" />
      <path d="M22 21a8 8 0 0 1 8-8h38a8 8 0 0 1 8 8z" fill="#fff" />
      {[25, 48, 71].flatMap((y) =>
        [36, 62].map((x) => (
          <g key={`${x} ${y}`}>
            <circle cx={x + 1} cy={y + 2} r="9.5" fill="#c3cad0" />
            <circle cx={x} cy={y} r="9.5" className="p-main" />
            <path d={`M${x - 6} ${y - 3}a7 7 0 0 1 7-4`} className="p-shine" />
          </g>
        )),
      )}
    </g>
  ),
  capsule: (
    <g transform="rotate(-38 50 50)">
      <rect x="15" y="38" width="76" height="34" rx="17" className="p-deep" opacity=".28" />
      <path d="M50 33H29a17 17 0 0 0 0 34h21z" className="p-main" />
      <path d="M50 33h21a17 17 0 0 1 0 34H50z" fill="#fff" />
      <path d="M50 58h36a17 17 0 0 1-15 9H50z" fill="#d6dce0" />
      <path d="M50 58H14a17 17 0 0 0 15 9h21z" className="p-deep" opacity=".55" />
      <path d="M27 41h46" className="p-shine" />
    </g>
  ),
  inhaler: (
    <g>
      <path
        d="M41 24h34v56a8 8 0 0 1-8 8H25a7 7 0 0 1-7-7V67h23z"
        className="p-deep"
        opacity=".28"
      />
      <rect x="42" y="9" width="25" height="30" rx="5" fill="#aab5bd" />
      <rect x="45" y="12" width="6" height="20" rx="3" fill="#e7ecef" />
      <path d="M37 27h35v50a8 8 0 0 1-8 8H22a7 7 0 0 1-7-7V63h22z" className="p-main" />
      <path d="M61 27h11v50a8 8 0 0 1-8 8h-9c4 0 6-4 6-8z" className="p-deep" opacity=".45" />
      <rect x="13" y="61" width="12" height="25" rx="5" className="p-deep" />
      <path d="M43 34v26" className="p-shine" />
    </g>
  ),
  injection: (
    <g>
      <path d="M31 36h34v44a9 9 0 0 1-9 9H40a9 9 0 0 1-9-9z" className="p-deep" opacity=".28" />
      <rect x="29" y="10" width="28" height="12" rx="3" className="p-main" />
      <rect x="32" y="21" width="22" height="9" fill="#aab5bd" />
      <path
        d="M32 30h22c0 5 6 6 6 13v35a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8V43c0-7 6-8 6-13z"
        fill="#fff"
      />
      <path d="M26 57h34v21a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8z" className="p-main" />
      <path d="M52 57h8v21a8 8 0 0 1-8 8h-5c3-1 5-4 5-8z" className="p-deep" opacity=".45" />
      <path d="M33 41v9" className="p-line" />
      <rect x="70" y="18" width="14" height="4" rx="2" className="p-deep" />
      <rect x="75" y="20" width="4" height="16" fill="#aab5bd" />
      <rect x="70" y="34" width="14" height="34" rx="3" fill="#fff" />
      <path d="M70 49h14v16a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z" className="p-main" />
      <path d="M77 68v20" stroke="#7d8a93" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  sachet: (
    <g transform="rotate(9 50 50)">
      <rect x="25" y="17" width="56" height="72" rx="3" className="p-deep" opacity=".28" />
      <path
        d="M21 13l4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3v72l-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3z"
        className="p-main"
      />
      <path d="M21 24h56v7H21z" className="p-deep" opacity=".4" />
      <path d="M49 40c9 11 13 16 13 22a13 13 0 0 1-26 0c0-6 4-11 13-22z" fill="#fff" />
      <path
        d="M42 62a7 7 0 0 0 6 7"
        className="p-main"
        fill="none"
        stroke="var(--main)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </g>
  ),
  syrup: (
    <g>
      <path
        d="M35 32h36v9c7 4 10 8 10 16v28a6 6 0 0 1-6 6H31a6 6 0 0 1-6-6V57c0-8 3-12 10-16z"
        className="p-deep"
        opacity=".28"
      />
      <rect x="34" y="8" width="31" height="19" rx="4" fill="#fff" />
      <path d="M40 11v13M46 11v13M52 11v13M58 11v13" stroke="#ccd4d9" strokeWidth="2" />
      <path
        d="M36 27h27v10c9 4 14 9 14 18v27a7 7 0 0 1-7 7H29a7 7 0 0 1-7-7V55c0-9 5-14 14-18z"
        className="p-main"
      />
      <path
        d="M64 38c8 4 13 9 13 17v27a7 7 0 0 1-7 7h-8c4-1 6-4 6-8V52c0-6-1-10-4-14z"
        className="p-deep"
        opacity=".45"
      />
      <rect x="22" y="54" width="55" height="22" fill="#fff" />
      <path d="M31 62h25M31 69h15" className="p-line" />
    </g>
  ),
  drops: (
    <g>
      <path d="M37 46h30v36a9 9 0 0 1-9 9H46a9 9 0 0 1-9-9z" className="p-deep" opacity=".28" />
      <path d="M46 8h10l3 18H43z" fill="#fff" />
      <rect x="37" y="25" width="28" height="13" rx="3" className="p-deep" />
      <path d="M34 38h34v39a10 10 0 0 1-10 10H44a10 10 0 0 1-10-10z" className="p-main" />
      <path d="M60 38h8v39a10 10 0 0 1-10 10h-5c4-1 7-4 7-9z" className="p-deep" opacity=".45" />
      <path d="M51 47c6 8 9 12 9 16a9 9 0 0 1-18 0c0-4 3-8 9-16z" fill="#fff" />
    </g>
  ),
  cream: (
    <g transform="rotate(-32 50 50)">
      <path d="M12 36l58-6v46l-58-6z" className="p-deep" opacity=".28" />
      <rect x="7" y="29" width="7" height="39" rx="2" fill="#e7ecef" />
      <path d="M13 30l55-5v47l-55-5z" className="p-main" />
      <path d="M13 53l55 2v17l-55-5z" className="p-deep" opacity=".45" />
      <rect x="26" y="37" width="30" height="21" rx="4" fill="#fff" />
      <path d="M32 44h18M32 51h11" className="p-line" />
      <rect x="68" y="35" width="7" height="27" rx="2" fill="#aab5bd" />
      <rect x="75" y="32" width="16" height="33" rx="4" fill="#fff" />
    </g>
  ),
  suppository: (
    <g transform="rotate(-24 50 50)">
      {[24, 54].map((y) => (
        <g key={y}>
          <path
            d={`M22 ${y + 4}h40c14 0 21 6 24 12-3 6-10 12-24 12H22z`}
            className="p-deep"
            opacity=".28"
          />
          <path d={`M18 ${y}h40c14 0 21 6 24 12-3 6-10 12-24 12H18z`} className="p-main" />
          <path d={`M18 ${y + 14}h64c-4 5-11 10-24 10H18z`} className="p-deep" opacity=".4" />
          <rect x="12" y={y - 2} width="9" height="28" rx="3" fill="#fff" />
        </g>
      ))}
    </g>
  ),
  other: (
    <g>
      <rect x="24" y="24" width="58" height="64" rx="6" className="p-deep" opacity=".28" />
      <rect x="20" y="19" width="58" height="64" rx="6" className="p-main" />
      <path d="M66 19h6a6 6 0 0 1 6 6v52a6 6 0 0 1-6 6h-6z" className="p-deep" opacity=".45" />
      <circle cx="43" cy="51" r="18" fill="#fff" />
      <path d="M43 41v20M33 51h20" className="p-line" />
    </g>
  ),
}
