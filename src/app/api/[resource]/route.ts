import { NextResponse } from 'next/server'
import { actions } from '../../../growsphere/actions'
import { prototypeStore } from '../../../growsphere/store'
import { catalog, personal } from '../../../server/catalog'
import { readState, withStore } from '../../../server/legacy-db'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ resource: string }> }

/** GET /api/guilds, /api/events, /api/notifications ... (see src/server/catalog.ts) */
export async function GET(_request: Request, { params }: Ctx) {
  const { resource } = await params
  if (Object.hasOwn(catalog, resource)) return NextResponse.json(catalog[resource])
  if (Object.hasOwn(personal, resource)) return NextResponse.json(personal[resource](readState()))
  return NextResponse.json({ error: `Unknown resource: ${resource}` }, { status: 404 })
}

/** POST /api/guilds  { "name": "...", "category": "..." } proposes a new guild. */
export async function POST(request: Request, { params }: Ctx) {
  const { resource } = await params
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  if (resource === 'guilds') {
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const category = typeof body.category === 'string' ? body.category.trim() : ''
    if (!name || !category) {
      return NextResponse.json({ error: 'name and category are required' }, { status: 400 })
    }
    const result = withStore(() => {
      prototypeStore.addProposal(name, category)
      return prototypeStore.get().proposals[0]
    })
    return NextResponse.json(result, { status: 201 })
  }
  if (resource === 'recognitions') {
    const result = withStore(() => actions.submitRecognition(body as never))
    return NextResponse.json(result, { status: result.success ? 201 : 400 })
  }
  return NextResponse.json({ error: `Cannot create ${resource}` }, { status: 405 })
}
