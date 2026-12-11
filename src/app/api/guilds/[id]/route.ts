import { route, item, readBody, callerId } from '../../../../server/http'
import { read, write } from '../../../../server/db'
import * as guilds from '../../../../server/services/guilds'

/** GET /guilds/{id} */
export const GET = route(({ request, params }) =>
  item(read((db) => guilds.detail(db, guilds.requireGuild(db, params.id), callerId(request)))),
)

/** PATCH /guilds/{id} (captain, co-captain or admin) */
export const PATCH = route(async ({ request, params }) => {
  const body = await readBody(request)
  return item(write((db) => guilds.updateGuild(db, callerId(request), params.id, body)))
})
