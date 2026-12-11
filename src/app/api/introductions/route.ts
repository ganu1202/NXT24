import { callerId, item, paged, readBody, route } from '../../../server/http'
import { read, write } from '../../../server/db'
import * as connect from '../../../server/services/connect'

/** GET /introductions */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  return paged(read((db) => connect.listIntroductions(db, me)), url)
})

/** POST /introductions */
export const POST = route(async ({ request }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => connect.createIntroduction(db, me, body)), 201)
})
