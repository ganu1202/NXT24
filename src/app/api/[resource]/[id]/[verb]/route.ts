import { NextResponse } from 'next/server'
import { actions } from '../../../../../growsphere/actions'
import { prototypeStore } from '../../../../../growsphere/store'
import { verbs } from '../../../../../server/catalog'
import { withStore } from '../../../../../server/legacy-db'

export const dynamic = 'force-dynamic'

type Action = (...args: unknown[]) => unknown

/**
 * POST /api/guilds/<id>/join | leave
 * POST /api/events/<id>/register | cancel
 * POST /api/courses/<id>/enroll          { guildId }
 * POST /api/questions/<id>/answer        { text, guildId }
 * POST /api/questions/<id>/vote
 * POST /api/challenges/<id>/join
 * POST /api/projects/<id>/request
 * POST /api/mentors/<id>/request         { objective }
 * POST /api/notifications/<id>/read      (id "all" marks every one)
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ resource: string; id: string; verb: string }> },
) {
  const { resource, id, verb } = await params
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>

  if (resource === 'notifications' && verb === 'read') {
    const state = withStore(() => {
      if (id === 'all') prototypeStore.markAllNotifications()
      else prototypeStore.markNotification(id)
      return prototypeStore.get().notifications
    })
    return NextResponse.json(state)
  }

  const build = Object.hasOwn(verbs, `${resource}.${verb}`) ? verbs[`${resource}.${verb}`] : null
  if (!build) {
    return NextResponse.json({ error: `Unknown action: ${resource}/${verb}` }, { status: 404 })
  }
  const { action, args } = build(id, body)
  const run = (actions as unknown as Record<string, Action>)[action]
  const result = withStore(() => run.apply(actions, args)) as { success?: boolean }
  return NextResponse.json(result, { status: result?.success === false ? 409 : 200 })
}
