import { item, route } from '../../../../../server/http'
import { read } from '../../../../../server/db'
import * as copilot from '../../../../../server/services/copilot'

/** GET /knowledge/documents/{id} */
export const GET = route(({ params }) => item(read((db) => copilot.documentDetail(db, params.id))))
