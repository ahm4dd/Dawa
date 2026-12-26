import type { OfficialMedicine } from './official-list.ts'

/** What a patient would call it. The exact official form is always shown next to it. */
export const medicineKinds = [
  'tablet',
  'capsule',
  'syrup',
  'sachet',
  'drops',
  'inhaler',
  'injection',
  'cream',
  'suppository',
  'other',
] as const
export type MedicineKind = (typeof medicineKinds)[number]

/** The first rule that fits decides, so the order matters. */
const RULES: readonly (readonly [RegExp, MedicineKind])[] = [
  [/injection|infusion|implant|intravenous|intramuscular|subcutaneous/u, 'injection'],
  [/suppositor|pessar|^vaginal (?:tablet|capsule)/u, 'suppository'],
  [/inhal|nebulis/u, 'inhaler'],
  [/drops/u, 'drops'],
  [/cream|ointment|\bgel\b|paste|cutaneous emulsion|lotion/u, 'cream'],
  [/powder for oral|granules|sachet|effervescent powder|oral powder/u, 'sachet'],
  [/tablet|caplet|lozenge|pastille/u, 'tablet'],
  [/capsule/u, 'capsule'],
  [
    /syrup|elixir|^(?:oral )?(?:solution|suspension|liquid|emulsion)$|oral (?:solution|suspension|liquid|emulsion)/u,
    'syrup',
  ],
]

/** The route decides where the form alone could mean several things. */
export function kindOf({ strength, route, form }: OfficialMedicine): MedicineKind {
  // Without a form, the words after the strength often name it.
  const text = (form || `${strength} ${route}`).toLowerCase()
  const kind = RULES.find(([pattern]) => pattern.test(text))?.[1] ?? 'other'
  return kind === 'syrup' && !/^(?:oral|)$/iu.test(route) ? 'other' : kind
}
