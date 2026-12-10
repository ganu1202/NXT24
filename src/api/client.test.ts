// Purpose: membership rules from the spec: duplicate joins are idempotent and leave/rejoin never duplicates.
import { beforeEach, describe, expect, it } from 'vitest'
import { joinGuild, leaveGuild, listAllMemberships } from './client'
import { resetDb } from './mockDb'

const who = 'emp-remote-member'
const mine = async (guildId: string) =>
  (await listAllMemberships()).filter((m) => m.employeeId === who && m.guildId === guildId)

beforeEach(() => resetDb())

describe('membership', () => {
  it('a duplicate join leaves exactly one membership', async () => {
    await joinGuild(who, 'guild-ai')
    await joinGuild(who, 'guild-ai')
    await Promise.all([joinGuild(who, 'guild-ai'), joinGuild(who, 'guild-ai')])
    expect(await mine('guild-ai')).toHaveLength(1)
  })

  it('leave then rejoin ends with one membership, and leaving twice is harmless', async () => {
    await joinGuild(who, 'guild-ai')
    await leaveGuild(who, 'guild-ai')
    await leaveGuild(who, 'guild-ai')
    expect(await mine('guild-ai')).toHaveLength(0)
    await joinGuild(who, 'guild-ai')
    expect(await mine('guild-ai')).toHaveLength(1)
  })
})
