import { route, item, callerId } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as guilds from '../../../../../server/services/guilds'

/** POST /guilds/{id}/memberships: join */
export const POST = route(({ request, params }) => item(write((db) => guilds.joinGuild(db, callerId(request), params.id)), 201))
