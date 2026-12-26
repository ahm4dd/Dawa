import { z } from './zod.ts'

export const medicineForm = z.enum(['tablet', 'capsule', 'inhaler', 'pen', 'sachet', 'syrup'])

export const medicine = z.object({
  id: z.uuid(),
  name: z.string(),
  strength: z.string(),
  form: medicineForm,
})

/** The list also says how people write the name, so that they can search for it (FR-CAT-010). */
export const listedMedicine = medicine.extend({
  /** Drafts for searching. Never shown. */
  spellings: z.object({ ckb: z.array(z.string()), ar: z.array(z.string()) }),
})
export const medicineList = z.array(listedMedicine)

export type Medicine = z.infer<typeof medicine>
export type ListedMedicine = z.infer<typeof listedMedicine>
export type MedicineForm = z.infer<typeof medicineForm>
