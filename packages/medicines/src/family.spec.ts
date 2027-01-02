import { describe, expect, it } from 'vitest'

import { families } from './family.ts'

import type { OfficialMedicine } from './official-list.ts'

const line = (name: string, strength = name): OfficialMedicine => ({
  code: '01-C00-001',
  name,
  strength,
  route: 'Oral',
  form: 'Tablet',
})
const LINES = [
  line('Omeprazole', 'Omeprazole 40mg'),
  line('Omeprazole 20mg'),
  line('Omeprazole', 'Omeprazole 10mg \\ sachet'),
  line('Rosuvastatin (as calcium)', 'Rosuvastatin (as calcium) 10mg'),
  line('Rosuvastatin (as calcium)', 'Rosuvastatin (as calcium) 10mg + Ezetimibe 10mg'),
  line('Haloperidol', 'Haloperidol 5mg'),
  line('Haloperidol', 'Haloperidol (as decanoate) 50mg/ml'),
  line('liraglutide', 'liraglutide 6mg/ml'),
  line('insulin degludec', 'insulin degludec 100IU/ml'),
  line('insulin degludec', 'insulin degludec 100IU+3.6 mg liraglutide\\ ml'),
  line('Fentanyl', 'Fentanyl 0.05mg/ml'),
  line('Fentanyl', 'Fentanyl 25 mcg /h'),
  line('Dimethyl Fumarate 240 mg'),
]
const familyOf = families(LINES)
const at = (index: number) => familyOf(LINES[index] as OfficialMedicine)

describe('FR-CAT-012 which lines are one medicine', () => {
  it('joins strengths, also where the agency writes them into the name', () => {
    expect(at(1)).toEqual(at(0))
    expect(at(2)).toEqual(at(0))
    expect(at(0).title).toBe('Omeprazole')
  })

  it('H-01 keeps a mixture apart, although the agency gives it the same name', () => {
    expect(at(4).key).not.toBe(at(3).key)
    expect(at(4).title).toBe('Ezetimibe + rosuvastatin')
  })

  it('H-01 keeps a depot injection apart', () => {
    expect(at(6).key).not.toBe(at(5).key)
    expect(at(6).title).toBe('Haloperidol decanoate')
  })

  it('H-01 does not join a line that names another substance without being understood', () => {
    expect(at(9).key).not.toBe(at(8).key)
  })

  it('joins a line that is not understood, but names nothing else', () => {
    expect(at(11).key).toBe(at(10).key)
  })

  it('H-01 says the second substance also where only the strength names it', () => {
    expect(at(9).title).toBe('Insulin degludec + liraglutide')
  })

  it('H-01 has no word in the title that is wrong for one of the lines', () => {
    const lines = [
      line('Fenofibrate Micronized', 'Fenofibrate Micronized 200mg'),
      line('Fenofibrate Micronized', 'Fenofibrate Micronized 67mg'),
      line('fenofibrate', 'fenofibrate 145 mg nanoparticle'),
    ]
    expect(families(lines)(lines[0] as OfficialMedicine).title).toBe('Fenofibrate')
  })

  it('H-01 keeps a depot injection apart, also if its line is not understood', () => {
    const lines = [
      line('Flupentixol', 'Flupentixol as di- Hydrochloride 1mg'),
      line('Flupentixol', 'Flupentixol decanoate 100mg/ml Concentrated'),
    ]
    const [tablet, depot] = lines.map((each) => families(lines)(each))
    expect(depot?.key).not.toBe(tablet?.key)
    expect(depot?.title).toBe('Flupentixol decanoate')
  })

  it('uses the words of the agency, without the amount', () => {
    expect(at(12).title).toBe('Dimethyl Fumarate')
  })
})
