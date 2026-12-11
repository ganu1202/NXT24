import { NextResponse } from 'next/server'
import { actions } from '../../../../growsphere/actions'
import { withStore } from '../../../../server/legacy-db'

export const dynamic = 'force-dynamic'

type Action = (...args: unknown[]) => unknown

/**
 * POST /api/actions/joinGuild  with  { "args": ["guild-photography"] }
 * Runs a GrowSphere action on the saved state and returns its result.
 */
export async function POST(request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  const action = Object.prototype.hasOwnProperty.call(actions, name)
    ? ((actions as unknown as Record<string, Action>)[name] as Action | undefined)
    : undefined
  if (typeof action !== 'function') {
    return NextResponse.json({ error: `Unknown action: ${name}` }, { status: 404 })
  }
  const body = (await request.json().catch(() => ({}))) as { args?: unknown }
  const args = Array.isArray(body.args) ? body.args : []
  const result = withStore(() => action.apply(actions, args))
  return NextResponse.json(result ?? { success: true })
}

/** GET /api/actions/<any>: lists what can be called. */
export function GET() {
  return NextResponse.json({ actions: Object.keys(actions) })
}
