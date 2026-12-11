import { paged, route } from '../../../server/http'
import { read } from '../../../server/db'
import * as extras from '../../../server/services/extras'

/** GET /games */
export const GET = route(({ url }) => paged(read((db) => extras.listGames(db)), url))
