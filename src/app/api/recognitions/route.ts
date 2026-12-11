import { callerId, item, paged, readBody, route } from '../../../server/http'
import { read, write } from '../../../server/db'
import * as connect from '../../../server/services/connect'

/** GET /recognitions */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  const q = url.searchParams
  return paged(read((db) => connect.listRecognitions(db, me, q)), url)
})

/** POST /recognitions */
export const POST = route(async ({ request }) => {
  const me = callerId(request)
  const body = await readBody(request)
  const result = write((db) => connect.createRecognition(db, me, body))
  return item(result.value, result.created ? 201 : 200)
})
