import { z } from './zod.ts'

/** What a patient would call it, for the picture and the filter. */
export const medicineForm = z.enum([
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
])

/**
 * An authority has recalled the medicine, or only some packs of it (FR-ADM-040). Without brand and
 * batch: all packs, and nobody can ask for it or offer it.
 */
export const recallNotice = z.strictObject({
  id: z.uuid(),
  brand: z.string().nullable(),
  batch: z.string().nullable(),
  authority: z.string(),
  reference: z.string(),
  /** The day in Baghdad. */
  issuedOn: z.iso.date(),
})
export type RecallNotice = z.infer<typeof recallNotice>

export const medicine = z.object({
  id: z.uuid(),
  /** Name, strength and official form are the words of the official list, in Latin letters. */
  name: z.string(),
  /** Empty if the name already says it. */
  strength: z.string(),
  form: medicineForm,
  /** The exact form, for example "Prolonged-release tablet". Empty if the source does not say. */
  officialForm: z.string(),
  /** How it is taken, for example "Ocular". Empty if the source does not say. */
  route: z.string(),
  /** Those in force. Missing if there are none, and in the results of the search. */
  recalls: z.array(recallNotice).optional(),
})

/** Of which all packs are recalled now (FR-ADM-042). */
export const recalledMedicines = z.array(medicine)

/** Nothing typed finds nothing (FR-CAT-010). */
export const medicineSearch = z.object({
  text: z.string().max(80).default(''),
  form: medicineForm.optional(),
})

/** One medicine and one brand, with the strength and form that fits best (FR-CAT-012). */
export const foundMedicine = medicine.extend({
  /** What the medicine is called, for all its strengths and forms. */
  title: z.string(),
  /** The brand by which it was found. Pharmacies are asked for the medicine, of any brand. */
  brand: z.string().optional(),
  /** The Arabic or Kurdish name by which it was found. */
  knownAs: z.string().optional(),
  /** The Arabic or Kurdish name of one ingredient, if the medicine was found by that. */
  ingredient: z.string().optional(),
  /** What there is of it, as far as it fits. */
  forms: z.array(medicineForm),
  /** How many strengths and forms fit. */
  lines: z.int().positive(),
})

export const foundMedicines = z.object({
  /** How many rows fit. The list holds only the best of them. */
  total: z.int(),
  medicines: z.array(foundMedicine),
  /** Nothing fits exactly. These names are only written in a similar way. */
  areSimilar: z.boolean(),
  /** The name of a controlled medicine was typed. Nobody can ask for one here (INV-09). */
  isControlled: z.boolean(),
  /** How many packs a patient can ask for (`P-23`). */
  mostPacks: z.int().positive(),
  /** How many medicines fit into one request (`P-05`). */
  mostLines: z.int().positive(),
})

/** Everything the list knows about one medicine, with all its strengths and forms. */
export const medicineDetails = z.object({
  title: z.string(),
  /** Its Arabic and Kurdish names, only for finding it. */
  names: z.array(z.string()),
  /** The same for single parts of a mixture. They are no names of the whole medicine (H-01). */
  ingredientNames: z.array(z.string()),
  /** Whether a pharmacist has confirmed all these names. */
  areNamesChecked: z.boolean(),
  /** The weakest first. Never a controlled or recalled one (INV-09). */
  lines: z.array(
    medicine.extend({
      /**
       * Brands of the same substance, taken in the same way. They may not be sold in this strength
       * (ADR-0027). Without those for children (H-01).
       */
      brands: z.array(z.string()),
    }),
  ),
})

export type Medicine = z.infer<typeof medicine>
export type FoundMedicine = z.infer<typeof foundMedicine>
export type MedicineForm = z.infer<typeof medicineForm>
export type MedicineSearch = z.infer<typeof medicineSearch>
export type FoundMedicines = z.infer<typeof foundMedicines>
export type MedicineDetails = z.infer<typeof medicineDetails>
