import { route, paged } from '../../../../../server/http'
import { read } from '../../../../../server/db'
import * as guilds from '../../../../../server/services/guilds'

/** GET /guilds/{id}/members */
export const GET = route(({ params, url }) => paged(read((db) => guilds.members(db, params.id)), url))
