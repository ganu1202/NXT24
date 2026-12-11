import { route, item, callerId } from '../../../../../../server/http'
import { write } from '../../../../../../server/db'
import * as xp from '../../../../../../server/services/xp'

/** POST /me/notifications/{id}/read */
export const POST = route(({ request, params }) => item(write((db) => xp.markRead(db, callerId(request), params.id))))
