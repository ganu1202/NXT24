import { callerId, item, paged, readBody, route } from '../../../../../server/http'
import { read, write } from '../../../../../server/db'
import * as community from '../../../../../server/services/community'

/** GET /guilds/{id}/posts */
export const GET = route(({ request, url, params }) => {
  const me = callerId(request)
  const q = url.searchParams
  return paged(read((db) => community.listPosts(db, me, params.id, q)), url)
})

/** POST /guilds/{id}/posts */
export const POST = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => community.createPost(db, me, params.id, body)), 201)
})
