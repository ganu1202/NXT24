import { route, item, paged, readBody, callerId } from '../../../../../server/http'
import { read, write } from '../../../../../server/db'
import * as guilds from '../../../../../server/services/guilds'

/** GET /guilds/{id}/groups */
export const GET = route(({ params, url }) => paged(read((db) => guilds.groups(db, params.id)), url))

/** POST /guilds/{id}/groups: create a chapter or squad */
export const POST = route(async ({ request, params }) => {
  const body = await readBody(request)
  return item(write((db) => guilds.createGroup(db, callerId(request), params.id, body)), 201)
})
