import { route, paged } from '../../../server/http'
import { read } from '../../../server/db'

/** GET /communities */
export const GET = route(({ url }) =>
  paged(read((db) => db.rows('communities').slice().sort((a, b) => String(a.name).localeCompare(String(b.name)))), url),
)
