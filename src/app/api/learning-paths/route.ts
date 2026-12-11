import { paged, route } from '../../../server/http'
import { read } from '../../../server/db'
import * as learning from '../../../server/services/learning'

/** GET /learning-paths */
export const GET = route(({ url }) => {
  const q = url.searchParams
  return paged(read((db) => learning.listPaths(db, q)), url)
})
