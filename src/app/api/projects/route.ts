import { callerId, paged, route } from '../../../server/http'
import { read } from '../../../server/db'
import * as community from '../../../server/services/community'

/** GET /projects */
export const GET = route(({ request, url }) => {
  const me = callerId(request)
  const q = url.searchParams
  return paged(read((db) => community.listProjects(db, me, q)), url)
})
