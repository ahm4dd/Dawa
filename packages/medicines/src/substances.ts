/** What a medicine contains, as one text. Two names with the same text contain the same. */
export type Substances = string

const list = (words: string): ReadonlySet<string> => new Set(words.trim().split(/\s+/u))

/** Say how it is dried or ground, not what it is. */
const NEUTRAL = list(`
  anhydrous base bp dried equivalent eur hemihydrate hydrate hydrated hydrous micronised micronized
  monohydrate dihydrate trihydrate tetrahydrate hexahydrate heptahydrate sesquihydrate ph purified
  usp`)

/**
 * What a substance is bound to, so that it can be swallowed or dissolved. "Metformin" and
 * "metformin hydrochloride" are the same to a patient. Acetate, succinate, propionate and similar
 * ones are not in here: they decide how long a medicine works (Depo-Medrol, Solu-Medrol).
 */
const SALTS = list(`
  arginine besilate besylate bisulfate bisulphate bitartrate bromide bromohydrate calcium camsilate
  cilexetil citrate dihydrochloride disodium edisylate erbumine etexilate fumarate gluconate hcl
  hemifumarate hydrobromide hydrochloride hydrogen hydrogensulfate hydrogensulphate lactate lysine
  magnesium malate maleate medoxomil mesilate mesylate nitrate olamine oxalate
  phosphate potassium propanediol proxetil axetil sodium sulfate tartrate tosilate tosylate tromethamine
  trometamol xinafoate xinofoate`)

/** Without a word that is in neither list, the whole name counts: sodium is not potassium. */
const SIMPLE = list(`
  acetate acid aluminium aluminum ammonium barium bicarbonate bismuth carbonate chloride cobalt
  copper cupric dioxide ferric ferrous fluoride gold hydroxide iodide iron lithium manganese
  nitrite oxide peroxide selenite silver strontium sulfide trisodium zinc`)

/**
 * Two ways to write the same substance: British or older names, and spellings of the agency. Only
 * by hand, because similar names are often different medicines: rituximab and cetuximab.
 */
const SAME: Readonly<Record<string, string>> = {
  acetaminophen: 'paracetamol',
  acyclovir: 'aciclovir',
  adrenaline: 'epinephrine',
  albuterol: 'salbutamol',
  alpha: 'alfa',
  aluminum: 'aluminium',
  amoxycillin: 'amoxicillin',
  beclomethasone: 'beclometasone',
  busulphan: 'busulfan',
  carbocistein: 'carbocisteine',
  carbocysteine: 'carbocisteine',
  cephalexin: 'cefalexin',
  cetrizine: 'cetirizine',
  chlorthalidone: 'chlortalidone',
  cholestyramine: 'colestyramine',
  cromoglycate: 'cromoglicate',
  cyanocobalamine: 'cyanocobalamin',
  cyanocobolamine: 'cyanocobalamin',
  cyclosporin: 'ciclosporin',
  cyclosporine: 'ciclosporin',
  decanoante: 'decanoate',
  delamanide: 'delamanid',
  dimethicone: 'dimeticone',
  dimethindene: 'dimetindene',
  emtricitabin: 'emtricitabine',
  ethinyloestradiol: 'ethinylestradiol',
  flupenthixol: 'flupentixol',
  frusemide: 'furosemide',
  fusidate: 'fusidic acid',
  gefetinib: 'gefitinib',
  hydrochlorthiazide: 'hydrochlorothiazide',
  hydrochlothiazide: 'hydrochlorothiazide',
  letrozol: 'letrozole',
  insluin: 'insulin',
  levothyroxin: 'levothyroxine',
  lignocaine: 'lidocaine',
  noradrenaline: 'norepinephrine',
  oestradiol: 'estradiol',
  oestriol: 'estriol',
  oestrogens: 'estrogens',
  polyhexanide: 'polihexanide',
  propafenon: 'propafenone',
  rifampin: 'rifampicin',
  simethcone: 'simeticone',
  simethicone: 'simeticone',
  sulphasalazine: 'sulfasalazine',
  sulphate: 'sulfate',
  sulphide: 'sulfide',
  thioguanine: 'tioguanine',
  thyroxine: 'levothyroxine',
  warfarine: 'warfarin',
}

const UNIT = String.raw`(?:%|mg|mcg|µg|μg|ug|microgram(?:me)?s?|gm?|kg|ml|iu|i\.u\.?|units?|mu|mmol|meq|million|billion|cfu)`
const AMOUNT = new RegExp(String.raw`\d[\d.,]*\s*${UNIT}(?![a-z])`, 'u')
/** Amounts and forms. Any other word after an amount could be a second substance. */
const AFTER_AMOUNT = list(`
  mg mcg g gm kg ml iu i u unit units w v dose doses metered per actuation tablet tablets tab caps
  capsule capsules cap ampoule ampoules amp vial vials syringe pen base solution suspension syrup
  injection inj infusion inhaler inhalar inhalation powder cream ointment gel drop drops spray for oral
  enteric coated film`)
/** Decide how a medicine works, so they count also in brackets: "(as dipropionate)". */
export const COUNTS_IN_BRACKETS = list(`
  acetate acetonide butyrate caproate cypionate decanoate dipropionate embonate enantate enanthate
  furoate palmitate pamoate pivalate propionate succinate undecanoate valerate`)

const wordsOf = (text: string): string[] =>
  text
    .replaceAll(/[^a-z\d]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((word) => SAME[word] ?? word)

const isKnownIn = (words: readonly string[], ...lists: ReadonlySet<string>[]): boolean =>
  words.every(
    (word) => /^\d+(?:m?c?g|gm|ml|iu)?$/u.test(word) || lists.some((each) => each.has(word)),
  )

/** "(as sodium)" says nothing new. Undefined for anything that may be another substance. */
function inBrackets(text: string, name = ''): string | undefined {
  if (/[+,;&]/u.test(text)) return undefined
  const said = new Set([...wordsOf(name), 'as', 'a', 'or', 'eq', 'salt'])
  const words = wordsOf(text).filter((word) => !said.has(word))
  if (!isKnownIn(words, NEUTRAL, SALTS, COUNTS_IN_BRACKETS, AFTER_AMOUNT)) return undefined
  return [...new Set(words.filter((word) => COUNTS_IN_BRACKETS.has(word)))].join(' ')
}

/** One substance, or undefined if any part of the text is not understood. */
function substanceOf(text: string): string | undefined {
  let isClear = true
  const open = text.replaceAll(/\(([^()]*)\)/gu, (_, inside: string) => {
    const kept = inBrackets(inside, text.replaceAll(/\([^()]*\)/gu, ' '))
    isClear &&= kept !== undefined
    return ` ${kept ?? ''} `
  })
  if (!isClear || /[()]/u.test(open)) return undefined
  const amount = AMOUNT.exec(open)
  const after = wordsOf(amount ? open.slice(amount.index) : '')
  const isTail = after.every((word) => /^\d+[a-z]*$/u.test(word) || AFTER_AMOUNT.has(word))
  if (!isTail) return undefined
  // "Clopidogrel as bisulphate" and "… equivalent to 10 mg …", which is cut before the amount.
  const [name = '', ...bound] = (amount ? open.slice(0, amount.index) : open).split(
    /\b(?:as|equivalent to|eq)\b/u,
  )
  const more = bound.map((part) => inBrackets(part))
  if (more.includes(undefined)) return undefined
  const words = wordsOf([name, ...more].join(' ')).filter((word) => !NEUTRAL.has(word))
  while (AFTER_AMOUNT.has(words.at(-1) ?? '')) words.pop()
  const core = words.filter((word) => !SALTS.has(word))
  return (core.every((word) => SIMPLE.has(word)) ? words : core).join(' ')
}

const plain = (name: string): string =>
  name
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll('\\', '/')
    .replaceAll('ethinyl estradiol', 'ethinylestradiol')
    .replaceAll('sacubitril valsartan', 'sacubitril + valsartan')
    // How it is made, and the other name of a vitamin: "Thiamine (Vitamin B1)".
    .replaceAll(/\(\s*(?:r-?\s?dna|vitamin [a-z]\d*)\s*\)/gu, ' ')

/**
 * The substances of a name, or undefined if it is not understood completely. It never guesses:
 * a missed second substance would connect a brand with the wrong medicine (H-01).
 */
export function substancesOf(name: string): Substances | undefined {
  const text = plain(name)
    // The agency writes a few lines as "Zarzio : filgrastim".
    .replace(/^[^:]*\s:\s/u, '')
  const parts = splitOutsideBrackets(text)
  // "50 mcg / dose" has two parts, and the second one names nothing.
  const naming = parts.filter((part) => !isKnownIn(wordsOf(part), AFTER_AMOUNT))
  return together(naming.map((part) => alternativesOf(part)))
}

/**
 * The substances of a line of the national list. Some lines name the second one only next to the
 * strength: "Insulin glargine", "100 units + lixisenatide 50 mcg/ml". If anything there is not
 * understood, the whole line is not.
 */
export function substancesOfLine(name: string, strength: string): Substances | undefined {
  const inName = new Set(wordsOf(plain(name)))
  const others = wordsOf(plain(strength)).filter((word) => !inName.has(word))
  const isOnlyAmount = others.every(
    (word) =>
      /^\d+[a-z]{0,3}$/u.test(word) ||
      [NEUTRAL, SALTS, AFTER_AMOUNT].some((each) => each.has(word)) ||
      ['as', 'a', 'or', 'eq'].includes(word),
  )
  return isOnlyAmount ? substancesOf(name) : substancesOf(strength)
}

/** The words that name a substance, without salts, amounts and forms. */
export const wordsOfSubstances = (text: string): string[] =>
  wordsOf(plain(text)).filter(
    (word) =>
      !/\d/u.test(word) && ![NEUTRAL, SALTS, SIMPLE, AFTER_AMOUNT].some((each) => each.has(word)),
  )

/** The same for a register that lists each substance separately. */
export const allSubstances = (names: readonly string[]): Substances | undefined =>
  together(names.map((name) => substancesOf(name)))

function together(parts: readonly (string | undefined)[]): Substances | undefined {
  if (parts.length === 0 || parts.some((part) => !part)) return undefined
  return [...new Set(parts.flatMap((part) => part?.split(' + ') ?? []))].toSorted().join(' + ')
}

/** "Cetirizine hydrochloride or dihydrochloride" is one substance, "A or B" is not understood. */
function alternativesOf(part: string): string | undefined {
  const [first = '', ...others] = part.split(/\bor\b(?![^(]*\))/u)
  const substance = substanceOf(first)
  const areSame = others.every((other) => {
    const words = wordsOf(other)
    return (
      isKnownIn(words, NEUTRAL, SALTS, AFTER_AMOUNT, new Set(['di', 'as', 'a'])) ||
      substanceOf(other) === substance
    )
  })
  return areSame ? substance : undefined
}

function splitOutsideBrackets(text: string): string[] {
  const parts = ['']
  let depth = 0
  for (const piece of text.split(/([()+,;&]|\band\b|\bwith\b|\/(?=\s*[a-z]{4}))/u)) {
    if (piece === '(') depth += 1
    if (piece === ')') depth -= 1
    if (depth === 0 && /^(?:[+,;&/]|and|with)$/u.test(piece)) parts.push('')
    else parts.push(`${parts.pop() ?? ''}${piece}`)
  }
  return parts
}
