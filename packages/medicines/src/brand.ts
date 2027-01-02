/** Where the brand ends and the rest of a product's name begins: an amount, a form or a note. */
const REST =
  /(?:[\s,(/-]|^)(?:\d|\(|(?:tab|tabs|tablets?|caps?|capsules?|caplets?|syrup|solution|suspension|cream|gel|ointment|lotion|inj|injection|infusion|vials?|amp|ampoules?|powder|film|coated|oral|eye|ear|nasal|cutaneous|vaginal|rectal|spray|drops?|effervescent|chewable|orodispersible|concentrate|suppositor(?:y|ies)|pessar(?:y|ies)|granules|hard|soft|prolonged|modified|gastro|f\/c|pfs|tm|inhaler|inhalation|nebuliser|lozenges?|patch(?:es)?|transdermal|pre-?filled|for|mg|bp|usp)\b)/iu

const lettersOf = (text: string): string[] => text.toLowerCase().match(/[a-z]{3,}/gu) ?? []

/** Whether a word is the name of a substance, also with another ending: "lidocain". */
function names(word: string, substance: string): boolean {
  if (word === substance) return true
  let same = 0
  while (same < word.length && word[same] === substance[same]) same += 1
  return same >= 5 && same >= substance.length - 2
}

/**
 * The brand in a product's name: "Panadol 500 mg Film-Coated Tablets" is "Panadol". Undefined if
 * it only repeats the substance, such as "Atorvastatin Krka": the search finds that already.
 */
export function brandOf(product: string, substances: readonly string[]): string | undefined {
  const name = product.normalize('NFKC').replaceAll(/[®™©]/gu, ' ').replaceAll(/\s+/gu, ' ').trim()
  const rest = REST.exec(name)
  const brand = (rest ? name.slice(0, rest.index) : name).replaceAll(
    /^[\s\-,.:/]+|[\s\-,.:/]+$/gu,
    '',
  )
  // Other letters come from a cell that was not read well.
  if (!/^[\p{Script=Latin}\d][\p{Script=Latin}\d\s&'.+/-]{2,39}$/u.test(brand)) return undefined
  if (/\d{2}[a-z]/iu.test(brand)) return undefined
  const known = substances.flatMap((substance) => lettersOf(substance))
  if (lettersOf(brand).some((word) => known.some((each) => names(word, each)))) return undefined
  return brand
}
