import { describe, expect, it } from 'vitest'

import { assertMayInvite, assertOwnerRule } from './invitation.js'

import type { Invitee } from './invitation.js'
import type { Actor, StaffRole } from '@/shared-kernel/actor.js'

const actor = (kind: Actor['kind'], role?: StaffRole): Actor => ({
  accountId: 'me',
  kind,
  name: 'Me',
  memberships: role ? [{ pharmacyId: 'own', pharmacyNumber: 1, role }] : [],
  sessionId: 'session',
  confirmedAt: new Date(),
})
const staff = (role: StaffRole, pharmacyId = 'own'): Invitee => ({
  kind: 'staff',
  name: 'New',
  role,
  pharmacyId,
})
const everybody: Invitee[] = [
  { kind: 'patient' },
  { kind: 'admin', name: 'New' },
  staff('OWNER'),
  staff('PHARMACIST'),
  staff('ASSISTANT'),
  staff('ASSISTANT', 'other'),
]
const invited = (by: Actor): Invitee[] =>
  everybody.filter((invitee) => {
    try {
      assertMayInvite(by, invitee)
      return true
    } catch {
      return false
    }
  })

describe('who may invite whom', () => {
  it('an administrator everybody, an owner only colleagues, all others nobody', () => {
    expect(invited(actor('admin'))).toEqual(everybody)
    expect(invited(actor('staff', 'OWNER'))).toEqual([staff('PHARMACIST'), staff('ASSISTANT')])
    for (const by of [
      actor('staff', 'PHARMACIST'),
      actor('staff', 'ASSISTANT'),
      actor('staff'),
      actor('patient'),
      actor('researcher'),
    ]) {
      expect(invited(by)).toEqual([])
    }
  })

  it('INV-16 the owner comes first and stays the only one', () => {
    expect(() => assertOwnerRule('OWNER', false)).not.toThrow()
    expect(() => assertOwnerRule('ASSISTANT', true)).not.toThrow()
    expect(() => assertOwnerRule('OWNER', true)).toThrow('has an owner')
    expect(() => assertOwnerRule('PHARMACIST', false)).toThrow('must join first')
  })
})
