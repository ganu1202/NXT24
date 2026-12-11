import { route, item, callerId } from '../../../../../../server/http'
import { write } from '../../../../../../server/db'
import * as guilds from '../../../../../../server/services/guilds'

/** DELETE /guilds/{id}/memberships/me: leave (history and XP are kept) */
export const DELETE = route(({ request, params }) => item(write((db) => guilds.leaveGuild(db, callerId(request), params.id))))
