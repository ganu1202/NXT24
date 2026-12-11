import { route, item, paged, readBody, callerId } from '../../../server/http'
import { read, write } from '../../../server/db'
import * as activities from '../../../server/services/activities'

/** GET /activities?guild_id=&community_id=&status=&participation_mode=&from=&to=&q=&registered=true */
export const GET = route(({ request, url }) => paged(read((db) => activities.list(db, callerId(request), url.searchParams)), url))

/** POST /activities */
export const POST = route(async ({ request }) => {
  const body = await readBody(request)
  return item(write((db) => activities.create(db, callerId(request), body)), 201)
})
