import { callerId, item, paged, readBody, route } from '../../../server/http'
import { read, write } from '../../../server/db'
import * as extras from '../../../server/services/extras'

/** GET /game-rooms */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  const q = url.searchParams
  return paged(read((db) => extras.listRooms(db, me, q)), url)
})

/** POST /game-rooms */
export const POST = route(async ({ request }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => extras.createRoom(db, me, body)), 201)
})
