import { NextResponse } from 'next/server'
import { route, callerId } from '../../../../../../server/http'
import { write } from '../../../../../../server/db'
import * as guilds from '../../../../../../server/services/guilds'

/** DELETE /guild-groups/{id}/members/me: leave */
export const DELETE = route(({ request, params }) => {
  write((db) => guilds.leaveGroup(db, callerId(request), params.id))
  return new NextResponse(null, { status: 204 })
})
