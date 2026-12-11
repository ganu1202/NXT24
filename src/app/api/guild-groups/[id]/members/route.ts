import { route, item, paged, callerId } from '../../../../../server/http'
import { read, write } from '../../../../../server/db'
import * as guilds from '../../../../../server/services/guilds'

/** GET /guild-groups/{id}/members */
export const GET = route(({ params, url }) => paged(read((db) => guilds.groupMembers(db, params.id)), url))

/** POST /guild-groups/{id}/members: join (needs an ACTIVE guild membership) */
export const POST = route(({ request, params }) => item(write((db) => guilds.joinGroup(db, callerId(request), params.id)), 201))
