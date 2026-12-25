/** Invented demo data. Generic names only, no controlled medicines, no real pharmacies. */
export const SAMPLE_MEDICINES = [
  { name: 'Insulin glargine', strength: '100 units/ml', form: 'pen' },
  { name: 'Salbutamol', strength: '100 mcg', form: 'inhaler' },
  { name: 'Budesonide + formoterol', strength: '160/4.5 mcg', form: 'inhaler' },
  { name: 'Levothyroxine', strength: '50 mcg', form: 'tablet' },
  { name: 'Levetiracetam', strength: '500 mg', form: 'tablet' },
  { name: 'Warfarin', strength: '5 mg', form: 'tablet' },
  { name: 'Metformin', strength: '850 mg', form: 'tablet' },
  { name: 'Tamoxifen', strength: '20 mg', form: 'tablet' },
  { name: 'Omeprazole', strength: '20 mg', form: 'capsule' },
  { name: 'Amoxicillin', strength: '500 mg', form: 'capsule' },
  { name: 'Paracetamol', strength: '120 mg/5 ml', form: 'syrup' },
  { name: 'Oral rehydration salts', strength: '20.5 g', form: 'sachet' },
] as const

export const SAMPLE_PHARMACY_NUMBERS = [1, 2, 3] as const
