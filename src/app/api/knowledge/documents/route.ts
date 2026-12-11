import { paged, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as copilot from '../../../../server/services/copilot'

/** GET /knowledge/documents */
export const GET = route(({ url }) => {
  const q = url.searchParams
  return paged(read((db) => copilot.listDocuments(db, q)), url)
})
