import { describe, expect, it } from 'vitest'

import { Staff } from './staff.js'

import type { Actor, StaffRole } from '@/shared-kernel/actor.js'

const by = (accountId: string, kind: Actor['kind'] = 'staff'): Actor => ({
  accountId,
  kind,
  name: accountId,
  memberships: [],
  sessionId: 'session',
  confirmedAt: new Date(),
})
const staff = (people: Record<string, StaffRole>): Staff =>
  new Staff(
    Object.entries(people).map(([accountId, role]) => ({ accountId, role, joinedAt: new Date() })),
  )
const team = staff({ dilan: 'OWNER', ara: 'ASSISTANT' })
const admin = by('shilan', 'admin')
const owner = by('dilan')

describe('the staff of one pharmacy', () => {
  it('INV-16 the owner comes first and stays the only one', () => {
    expect(() => staff({}).assertRoomFor('OWNER')).not.toThrow()
    expect(() => staff({}).assertRoomFor('PHARMACIST')).toThrow('must join first')
    expect(() => team.assertRoomFor('ASSISTANT')).not.toThrow()
    expect(() => team.assertRoomFor('OWNER')).toThrow('has an owner')
  })

  it('INV-16 a role changes, but never from or to owner', () => {
    expect(team.mayChangeRole(owner, 'ara', 'PHARMACIST')).toBe(true)
    expect(team.mayChangeRole(owner, 'ara', 'ASSISTANT')).toBe(false)
    expect(() => team.mayChangeRole(owner, 'ara', 'OWNER')).toThrow('transfer')
    expect(() => team.mayChangeRole(admin, 'dilan', 'ASSISTANT')).toThrow('transfer')
  })

  it('INV-16 the owner leaves last', () => {
    expect(() => team.assertMayRemove(owner, 'ara')).not.toThrow()
    expect(() => team.assertMayRemove(admin, 'dilan')).toThrow('needs its owner')
    expect(() => staff({ dilan: 'OWNER' }).assertMayRemove(admin, 'dilan')).not.toThrow()
  })

  it('FR-ACC-019 only an administrator replaces the device of somebody with two workplaces', () => {
    expect(() => team.assertMayReplaceDevice(owner, 'ara', 1)).not.toThrow()
    expect(() => team.assertMayReplaceDevice(owner, 'ara', 2)).toThrow('somewhere else')
    expect(() => team.assertMayReplaceDevice(admin, 'ara', 2)).not.toThrow()
  })

  it('nobody decides about themselves, or about people who do not work here', () => {
    const decisions = [
      (accountId: string) => team.mayChangeRole(owner, accountId, 'ASSISTANT'),
      (accountId: string) => team.assertMayRemove(owner, accountId),
      (accountId: string) => team.assertMayReplaceDevice(owner, accountId, 1),
    ]
    for (const decide of decisions) {
      expect(() => decide('dilan')).toThrow('Somebody else')
      expect(() => decide('stranger')).toThrow('does not work here')
    }
  })
})
