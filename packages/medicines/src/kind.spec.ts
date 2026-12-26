import { expect, it } from 'vitest'

import { kindOf } from './kind.ts'

it.each([
  ['Prolonged-release tablet', 'Oral', 'tablet'],
  ['Vaginal tablet', 'Vaginal', 'suppository'],
  ['Capsule, hard', 'Oral', 'capsule'],
  ['Powder for solution for injection', 'Intravenous', 'injection'],
  ['Powder for oral suspension', 'Oral', 'sachet'],
  ['Oral suspension', 'Oral', 'syrup'],
  ['Eye drops, solution', 'Ocular', 'drops'],
  ['Eye ointment', 'Ocular', 'cream'],
  ['Nebuliser solution', 'Inhalation', 'inhaler'],
  ['Solution', 'Cutaneous', 'other'],
  ['Transdermal patch', 'Transdermal', 'other'],
  ['', 'Intravenous', 'injection'],
  ['', 'Oral', 'other'],
])('calls "%s" (%s) %s', (form, route, kind) => {
  expect(kindOf({ code: '1', name: 'A', strength: '5mg', route, form })).toBe(kind)
})
