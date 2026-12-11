import { NextResponse } from 'next/server'
import { initialState } from '../../../../growsphere/store'
import { writeState } from '../../../../server/legacy-db'

export const dynamic = 'force-dynamic'

/** POST /api/state/reset: back to the seeded demo data. */
export function POST() {
  const fresh = structuredClone(initialState)
  writeState(fresh)
  return NextResponse.json(fresh)
}
