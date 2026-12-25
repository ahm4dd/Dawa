import { z } from './zod.ts'

export const medicineForm = z.enum(['tablet', 'capsule', 'inhaler', 'pen', 'sachet', 'syrup'])

export const medicine = z.object({
  id: z.uuid(),
  name: z.string(),
  strength: z.string(),
  form: medicineForm,
})
export const medicineList = z.array(medicine)

export type Medicine = z.infer<typeof medicine>
export type MedicineForm = z.infer<typeof medicineForm>
