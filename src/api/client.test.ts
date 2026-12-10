// Purpose: membership rules from the spec: duplicate joins are idempotent and leave/rejoin never duplicates.
import { beforeEach, describe, expect, it } from 'vitest'
import { joinGuild, leaveGuild, listAllMemberships, listCourses, submitQuizAttempt, toPublic } from './client'
import { readDb, resetDb } from './mockDb'
import { seedEmployees } from './seed'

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

describe('public profile', () => {
  it('drops hidden fields entirely, so they cannot leak into search or lists', () => {
    const hidden = { ...seedEmployees[0], privacy: { ...seedEmployees[0].privacy, showLocation: false, showInterests: false } }
    const shown = toPublic(hidden)
    expect(shown).not.toHaveProperty('location', hidden.location)
    expect(shown.location).toBeUndefined()
    expect(shown.interests).toBeUndefined()
    expect(JSON.stringify(shown)).not.toContain(hidden.location)
  })
})

describe('learning awards (end to end through the mock API)', () => {
  const pass = { employeeId: 'emp-remote-member', guildId: 'guild-running', courseId: 'course-run-start', moduleId: 'mod-run-1', answers: [0] }

  it('a replayed quiz pass awards XP and RP exactly once', async () => {
    const first = await submitQuizAttempt(pass)
    const replay = await submitQuizAttempt(pass)
    expect(first.awarded.map((e) => e.amount)).toEqual([30, 5])
    expect(replay.awarded).toHaveLength(0)
    expect(readDb().ledger).toHaveLength(2)
    expect(readDb().attempts).toHaveLength(2)
  })

  it('a failed attempt awards nothing', async () => {
    const result = await submitQuizAttempt({ ...pass, answers: [2] })
    expect(result.attempt.passed).toBe(false)
    expect(readDb().ledger).toHaveLength(0)
  })

  it('never sends the answer key to the browser', async () => {
    const [course] = await listCourses('guild-running')
    expect(JSON.stringify(course)).not.toContain('answerIndex')
  })

  it('refuses quiz attempts from non-members', async () => {
    await expect(submitQuizAttempt({ ...pass, employeeId: 'emp-office-member' })).rejects.toThrow('Join')
  })
})
