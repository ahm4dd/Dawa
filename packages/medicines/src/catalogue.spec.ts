import { describe, expect, it } from 'vitest'

import { buildCatalogue } from './catalogue.ts'
import { compare, fromFile, readPage, readTotal, tidy, toFile } from './official-list.ts'

import { readCatalogue } from './index.ts'

import type { OfficialMedicine } from './official-list.ts'

const PAGE = `<p>4,213 approved products</p><ul>
  <li class="pub-row"><span class="pub-code">01-C00-003</span>
    <span><b>Atenolol</b><span class="pub-small">Atenolol 100mg &#xB7; Oral</span></span>
    <span class="pub-tag">Tablet</span></li>
  <li class="pub-row"><span class="pub-code">NML-1</span>
    <span><b>&quot;Vitamin C &amp; Zinc&quot;</b><span class="pub-small">5  mg</span></span></li>
</ul>`

const official = (name: string, more: Partial<OfficialMedicine> = {}): OfficialMedicine => ({
  code: '01-C00-001',
  name,
  strength: '5mg',
  route: 'Oral',
  form: 'Tablet',
  ...more,
})

const build = (...list: OfficialMedicine[]) => buildCatalogue(list, ['morphine'], [])

describe('reading the official list', () => {
  it('takes every part of a line, and leaves empty what the agency leaves empty', () => {
    expect(readTotal(PAGE)).toBe(4213)
    expect(readPage(PAGE)).toEqual([
      official('Atenolol', { code: '01-C00-003', strength: 'Atenolol 100mg' }),
      { code: 'NML-1', name: 'Vitamin C & Zinc', strength: '5 mg', route: '', form: '' },
    ])
  })

  it('writes a file that reads back the same, also with an empty last cell', () => {
    const list = tidy([official('B', { code: '2', form: '' }), official('A'), official('A')])
    expect(list).toHaveLength(2)
    expect(fromFile(toFile(list))).toEqual(list)
  })

  it('FR-CAT-004 uses nothing when one line is broken', () => {
    expect(() => fromFile(`${toFile([official('A')])}only a code\n`)).toThrow('Line 3 is broken')
    expect(() => fromFile('other\tcolumns\n')).toThrow('Unexpected columns')
  })

  it('says what is new and what is gone', () => {
    const { added, removed } = compare(
      [official('A'), official('B')],
      [official('B'), official('C')],
    )
    expect([added, removed].map((list) => list.map(({ name }) => name))).toEqual([['C'], ['A']])
  })
})

describe('building the catalogue', () => {
  it('removes a repeated name from the strength and nothing else', () => {
    const strengths = build(
      official('Atenolol', { strength: 'Atenolol 100mg' }),
      official('Iron', { strength: 'Iron (as sulphate) 65mg' }),
      official('Zinc 5mg', { strength: 'Zinc 5mg' }),
    ).map(({ strength }) => strength)
    expect(strengths).toEqual(['100mg', 'Iron (as sulphate) 65mg', ''])
  })

  it('leaves out a line without a name, and a repeated medicine', () => {
    expect(build(official(''), official('A'), official('a', { code: '9' }))).toMatchObject([
      { code: '01-C00-001', name: 'A' },
    ])
  })
})

describe('the list in this version', () => {
  const catalogue = readCatalogue()
  const named = (pattern: RegExp) =>
    catalogue.filter(({ name, strength }) => pattern.test(`${name} ${strength}`))

  it('FR-CAT-001 holds thousands of medicines, each with code, name and source words', () => {
    expect(catalogue.length).toBeGreaterThan(3500)
    for (const { code, name } of catalogue) expect([code, name]).not.toContain('')
  })

  // The words of the official list, with its own mistakes in spelling.
  it.each([
    'tramadol',
    'pregabalin',
    'gabapentin',
    'morphine sul',
    'codeine',
    'fentanyl',
    'entanyl',
    'pethidine',
    'oxycodone',
    'ketamine',
    'diazepam',
    'alprazolam',
    'clonazepam',
    'midazolam',
    'zolpidem',
    'phenobarb',
    'methylphenidate',
    'dexamphetamine',
    'testosterone',
    'nandrolon',
  ])('INV-09 marks every medicine with %s as controlled', (word) => {
    const found = named(new RegExp(word, 'iu'))
    expect(found.length).toBeGreaterThan(0)
    expect(found.filter(({ controlled }) => !controlled)).toEqual([])
  })

  it('INV-09 does not block common medicines by mistake', () => {
    for (const word of [/^insulin/iu, /^metformin/iu, /^salbutamol/iu, /^apomorphine/iu]) {
      const found = named(word)
      expect(found.length).toBeGreaterThan(0)
      expect(found.filter(({ controlled }) => controlled)).toEqual([])
    }
  })

  it('FR-CAT-010 finds a medicine for every spelling', () => {
    const spelled = new Set(catalogue.map(({ spellings }) => spellings))
    // 41 spellings, and the empty one for all others.
    expect(spelled.size).toBe(42)
    for (const { ckb, ar } of spelled) {
      for (const word of [...ckb, ...ar]) expect(word).toMatch(/^[\p{Script=Arabic}\s]+$/u)
    }
  })
})
