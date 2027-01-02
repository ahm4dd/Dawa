import { describe, expect, it } from 'vitest'

import { toGivenAnswer, toPatientRequest, toPharmacyRequest } from './request-mappers.js'

import type {
  BoardEntry,
  PatientRequestView,
} from '@/modules/discovery/application/queries/request-views.js'

const NAME = { ckb: 'ckb', ar: 'ar', en: 'en' }
const MEDICINE = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Amoxicillin',
  strength: '500 mg',
  form: 'capsule' as const,
  officialForm: 'Capsule',
  route: 'oral',
}

describe('discovery interface mappers', () => {
  it('maps patient request views to ISO 8601 UTC contract DTOs', () => {
    const t0 = new Date('2027-01-09T12:00:00.000Z')
    const t1 = new Date('2027-01-09T12:05:00.000Z')
    const t2 = new Date('2027-01-09T13:00:00.000Z')
    const view: PatientRequestView = {
      id: '00000000-0000-4000-8000-000000000010',
      publicRef: 'R-7KQ2M',
      lines: [
        {
          id: '00000000-0000-4000-8000-000000000020',
          medicine: MEDICINE,
          typed: null,
          packs: 2,
        },
      ],
      asked: 3,
      answered: 1,
      offers: [
        {
          pharmacy: {
            id: '00000000-0000-4000-8000-000000000030',
            number: 1,
            name: NAME,
            addressCkb: 'ckb',
            addressAr: 'ar',
            addressEn: 'en',
            phone: '07700000000',
            openings: [{ from: t0, until: t2 }],
          },
          lines: [
            {
              id: '00000000-0000-4000-8000-000000000020',
              answeredAt: t1,
              status: 'ALTERNATIVE',
              offered: { medicine: MEDICINE, packs: 1 },
            },
          ],
        },
      ],
      earlierOffers: [
        {
          pharmacy: { id: '00000000-0000-4000-8000-000000000031', number: 2, name: NAME },
          lineId: '00000000-0000-4000-8000-000000000020',
          answeredAt: t0,
          withdrawnAt: t1,
        },
      ],
      askedAt: t0,
      answersUntil: t2,
      expiresAt: t2,
      closed: false,
      ended: false,
    }

    const dto = toPatientRequest(view)
    expect(dto.reference).toBe('R-7KQ2M')
    expect(dto.askedAt).toBe('2027-01-09T12:00:00.000Z')
    expect(dto.offers[0]?.lines[0]?.answeredAt).toBe('2027-01-09T12:05:00.000Z')
    expect(dto.offers[0]?.lines[0]).toMatchObject({
      answer: 'alternative',
      offered: { medicine: MEDICINE, packs: 1 },
    })
    expect(dto.earlierOffers[0]?.withdrawnAt).toBe('2027-01-09T12:05:00.000Z')
  })

  it('INV-03 maps pharmacy board entries without patient fields and maps answers cleanly', () => {
    const t0 = new Date('2027-01-09T12:00:00.000Z')
    const t2 = new Date('2027-01-09T13:00:00.000Z')
    const entry: BoardEntry = {
      id: '00000000-0000-4000-8000-000000000040',
      publicRef: 'R-7KQ2M',
      lines: [
        {
          id: '00000000-0000-4000-8000-000000000020',
          medicine: MEDICINE,
          typed: null,
          packs: 1,
          answer: 'AVAILABLE',
          offered: null,
        },
      ],
      askedAt: t0,
      answerUntil: t2,
      closed: false,
    }

    const dto = toPharmacyRequest(entry)
    expect(dto).toEqual({
      id: entry.id,
      reference: 'R-7KQ2M',
      lines: [
        {
          id: entry.lines[0]?.id,
          medicine: MEDICINE,
          typed: null,
          packs: 1,
          answer: 'available',
          offered: null,
        },
      ],
      askedAt: '2027-01-09T12:00:00.000Z',
      answerUntil: '2027-01-09T13:00:00.000Z',
      closed: false,
    })
    expect('patientId' in dto).toBe(false)
    expect(toGivenAnswer({ lineId: 'l1', answer: 'unavailable' })).toEqual({
      lineId: 'l1',
      status: 'UNAVAILABLE',
    })
    expect(
      toGivenAnswer({ lineId: 'l1', answer: 'alternative', medicineId: 'med-1', packs: 2 }),
    ).toEqual({ lineId: 'l1', status: 'ALTERNATIVE', medicineId: 'med-1', packs: 2 })
  })
})
