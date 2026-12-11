import { callerId, item, paged, readBody, route } from '../../../../../server/http'
import { read, write } from '../../../../../server/db'
import * as community from '../../../../../server/services/community'

/** GET /posts/{id}/comments */
export const GET = route(({ url, params }) => paged(read((db) => community.listComments(db, params.id)), url))

/** POST /posts/{id}/comments */
export const POST = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => community.createComment(db, me, params.id, body)), 201)
})
