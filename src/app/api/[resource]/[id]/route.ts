import { NextResponse } from 'next/server'
import { catalog } from '../../../../server/catalog'

export const dynamic = 'force-dynamic'

/** GET /api/guilds/guild-photography, /api/events/<id> ... one item by its id. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ resource: string; id: string }> },
) {
  const { resource, id } = await params
  if (!Object.hasOwn(catalog, resource)) {
    return NextResponse.json({ error: `Unknown resource: ${resource}` }, { status: 404 })
  }
  const item = catalog[resource].find((entry) => (entry as { id?: string }).id === id)
  if (!item) return NextResponse.json({ error: `${resource}/${id} not found` }, { status: 404 })
  return NextResponse.json(item)
}
