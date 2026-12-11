import { paged, route } from '../../../server/http'
import { read } from '../../../server/db'
import * as community from '../../../server/services/community'

/** GET /mentors */
export const GET = route(({ url }) => {
  const q = url.searchParams
  return paged(read((db) => community.listMentors(db, q)), url)
})
