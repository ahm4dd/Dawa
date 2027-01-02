import { describe, expect, it } from 'vitest'

import { areOther, licenceFrom, papersFrom, readPlace, typedPapersOf } from './papers'

const DOOR = { latitude: 35.5612, longitude: 45.4301 }
const papers = {
  legalName: 'Example Ltd',
  ownerName: 'Example pharmacist',
  syndicateNumber: 'S-1',
  district: 'Example',
  ...DOOR,
}

describe('FR-PHA-001 the place, as people copy it from a map', () => {
  it.each([
    '35.5612, 45.4301',
    '35.5612,45.4301',
    '  35.5612 45.4301 ',
    '(35.5612, 45.4301)',
    '35.5612°, 45.4301°',
    '\u200E35.5612, 45.4301\u200E',
    '٣٥٫٥٦١٢، ٤٥٫٤٣٠١',
    '۳۵.۵۶۱۲، ۴۵.۴۳۰۱',
  ])('reads %s', (text) => {
    expect(readPlace(text)).toEqual(DOOR)
  })

  it.each([
    ['nothing', ''],
    ['only one number', '35.5612'],
    ['three numbers', '35.5612, 45.4301, 17'],
    ['the longitude first', '45.4301, 35.5612'],
    ['a place outside Iraq', '52.52, 13.405'],
    ['a link', 'https://example.com/@35.5612,45.4301'],
    ['a comma inside a number', '35,5612, 45,4301'],
    ['one number with a comma', '35,45'],
    ['a whole degree', '35.5612, 45'],
  ])('refuses %s', (_, text) => {
    expect(readPlace(text)).toBeUndefined()
  })
})

describe('FR-PHA-008 the other papers', () => {
  it('come back as they were stored', () => {
    const same = papersFrom(typedPapersOf(papers), papers)
    expect(same).toEqual(papers)
    expect(areOther(papers, same)).toBe(false)
  })

  it.each([
    { legalName: 'Other' },
    { ownerName: 'Other' },
    { syndicateNumber: 'Other' },
    { district: 'Other' },
    { place: '35.5613, 45.4301' },
    { place: '35.5612, 45.4302' },
  ])('are others with %o', (changed) => {
    expect(areOther(papers, papersFrom({ ...typedPapersOf(papers), ...changed }, papers))).toBe(
      true,
    )
  })

  it('keep a place of whole degrees that nobody has touched', () => {
    const whole = { ...papers, latitude: 35, longitude: 45 }
    const typed = typedPapersOf(whole)
    expect(papersFrom({ ...typed, district: 'Other' }, whole)).toEqual({
      ...whole,
      district: 'Other',
    })
    expect(papersFrom({ ...typed, place: '35, 46' }, whole)).toBeUndefined()
  })

  it('are nothing as long as one is missing', () => {
    expect(papersFrom({ ...typedPapersOf(papers), ownerName: ' ' }, papers)).toBeUndefined()
    expect(papersFrom(typedPapersOf(null), null)).toBeUndefined()
    expect(areOther(null, undefined)).toBe(false)
  })

  it('are new for a pharmacy that had none', () => {
    expect(areOther(null, papers)).toBe(true)
  })
})

describe('FR-PHA-009 the licence', () => {
  const licence = { number: 'A-1', authority: 'Example', expiresOn: '2027-01-02' }

  it('counts on its last day, and not after it', () => {
    expect(licenceFrom(licence, '2027-01-02')).toEqual(licence)
    expect(licenceFrom(licence, '2027-01-03')).toBeUndefined()
  })

  it('needs all three', () => {
    for (const part of ['number', 'authority', 'expiresOn']) {
      expect(licenceFrom({ ...licence, [part]: '' }, '2027-01-02')).toBeUndefined()
    }
  })
})
