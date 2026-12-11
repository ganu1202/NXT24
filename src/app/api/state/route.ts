import { NextResponse } from 'next/server'
import { isState, readState, writeState } from '../../../server/legacy-db'

export const dynamic = 'force-dynamic'

/** GET /api/state: everything the signed-in employee has done. */
export function GET() {
  return NextResponse.json(readState())
}

/** PUT /api/state: replace the saved state (the browser uses this after every change). */
export async function PUT(request: Request) {
  const body: unknown = await request.json().catch(() => null)
  if (!isState(body)) return NextResponse.json({ error: 'Invalid state' }, { status: 400 })
  writeState(body)
  return NextResponse.json({ ok: true })
}
