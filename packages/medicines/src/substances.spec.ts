import { describe, expect, it } from 'vitest'

import { productOf } from './leads-to.ts'
import { substancesOf } from './substances.ts'

const line = (name: string, strength: string, route = 'Oral', form = 'Tablet') =>
  productOf({ code: '1', name, strength, route, form })

describe('H-01 what a medicine contains', () => {
  it.each([
    ['Metformin Hydrochloride', 'metformin'],
    ['Amlodipine (as besylate) 5mg', 'amlodipine'],
    ['Clopidogrel as Bisulphate', 'clopidogrel'],
    ['Furosemide(Frusemide)', 'furosemide'],
    ['Cetirizine Hydrochloride or Di- Hydrochloride', 'cetirizine'],
    ['Zarzio : filgrastim', 'filgrastim'],
    ['Insluin glargine', 'insulin glargine'],
    [
      'Salmeterol (as xinafoate) 50mcg + fluticasone propionate 100mcg/ dose',
      'fluticasone propionate + salmeterol',
    ],
    ['Amoxicillin and Clavulanic acid', 'amoxicillin + clavulanic acid'],
  ])('%s', (name, expected) => {
    expect(substancesOf(name)).toBe(expected)
  })

  it('never makes simple salts the same', () => {
    const salts = [
      'Sodium chloride',
      'Potassium chloride',
      'Calcium chloride',
      'Sodium bicarbonate',
      'Magnesium sulphate',
      'Zinc sulphate',
      'Ferrous sulphate',
      'Potassium citrate',
    ]
    expect(new Set(salts.map((name) => substancesOf(name))).size).toBe(salts.length)
  })

  it.each([
    ['Methylprednisolone acetate', 'Methylprednisolone (as sodium succinate)'],
    ['Betamethasone valerate', 'Betamethasone (as dipropionate)'],
    ['Folinic acid', 'Folic acid'],
    ['Rituximab', 'Cetuximab'],
    ['Interferon beta 1a', 'Interferon beta 1b'],
    ['Phytomenadione(Vitamin K1) mixed micelles', 'Phytomenadione'],
  ])('keeps %s and %s apart', (one, other) => {
    expect(substancesOf(one)).toBeDefined()
    expect(substancesOf(one)).not.toBe(substancesOf(other))
  })

  it.each([
    'Paracetamol 500mg codeine 8mg',
    'Amoxicillin (with clavulanic acid)',
    'Drug one or another drug',
    'Something ( without an end',
    '',
  ])('understands nothing rather than half of it: %s', (name) => {
    expect(substancesOf(name)).toBeUndefined()
  })

  it('reads a second substance that stands only next to the strength', () => {
    expect(
      line('Rosuvastatin ( as calcium )', 'Rosuvastatin ( as calcium ) 10mg + Ezetimibe 10mg'),
    ).toMatchObject({ substances: 'ezetimibe + rosuvastatin' })
    expect(
      line('insulin degludec', String.raw`insulin degludec 100IU+3.6 mg liraglutide\ ml`),
    ).toBeUndefined()
    expect(
      line('Insluin glargine', String.raw`Insluin glargine (r-DNA) 100IU\ml (eq. 3.64mg )`),
    ).toMatchObject({ substances: 'insulin glargine' })
    expect(line('Atenolol', 'Atenolol 100mg')).toMatchObject({ substances: 'atenolol' })
  })

  it('tells ways of taking and slow release apart', () => {
    expect(line('Diclofenac', '1%', 'Cutaneous', 'Gel')).toMatchObject({ way: 'skin' })
    expect(line('Diclofenac', '75mg', 'Oral', 'Prolonged-release tablet')).toMatchObject({
      way: 'swallowed',
      special: 'slow',
    })
    expect(line('Diclofenac', '50mg')).toMatchObject({ way: 'swallowed', special: '' })
    expect(line('Diclofenac', '50mg', '', '')).toBeUndefined()
  })
})
