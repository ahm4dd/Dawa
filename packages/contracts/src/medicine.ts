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
})

/** Nothing typed gives the beginning of the list (FR-CAT-010). */
export const medicineSearch = z.object({
  text: z.string().max(80).default(''),
  form: medicineForm.optional(),
})

export const foundMedicines = z.object({
  /** How many fit. The list holds only the best of them. */
  total: z.int(),
  medicines: z.array(medicine),
  /** How many packs a patient can ask for (`P-23`). */
  mostPacks: z.int().positive(),
})

export type Medicine = z.infer<typeof medicine>
export type MedicineForm = z.infer<typeof medicineForm>
export type MedicineSearch = z.infer<typeof medicineSearch>
export type FoundMedicines = z.infer<typeof foundMedicines>
