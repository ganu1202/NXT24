// Purpose: logic behind /api/guild-requests. data/guild-requests.json is edited by hand to approve or
// reject, so every GET re-reads and re-validates it. The handlers are pure (file access is passed in)
// so tests never touch the disk. POST is added with the request form (page 12).
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { guildRequestSchema } from '@/api/schemas'

export type ApiResult = { status: number; body: unknown }

const REQUESTS_FILE = path.join(process.cwd(), 'data', 'guild-requests.json')

/** Returns the file text, or null when the file does not exist yet (treated as no requests). */
export async function readRequestsFile(): Promise<string | null> {
  try {
    return await readFile(REQUESTS_FILE, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export async function handleGetGuildRequests(readText: () => Promise<string | null>): Promise<ApiResult> {
  const text = await readText()
  if (text === null || text.trim() === '') return { status: 200, body: [] }

  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    // A hand edit with a typo should say so clearly instead of looking like "no requests".
    return { status: 500, body: { error: 'data/guild-requests.json is not valid JSON' } }
  }

  const parsed = z.array(guildRequestSchema).safeParse(json)
  if (!parsed.success) {
    return { status: 500, body: { error: 'data/guild-requests.json has an invalid entry', issues: parsed.error.issues } }
  }
  return { status: 200, body: parsed.data }
}
