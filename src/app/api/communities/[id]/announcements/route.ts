import { callerId, item, paged, readBody, route } from '../../../../../server/http'
import { read, write } from '../../../../../server/db'
import * as community from '../../../../../server/services/community'

/** GET /communities/{id}/announcements */
export const GET = route(({ url, params }) => paged(read((db) => community.listAnnouncements(db, params.id)), url))

/** POST /communities/{id}/announcements */
export const POST = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => community.createAnnouncement(db, me, params.id, body)), 201)
})
