import { route, item, callerId } from '../../../../../../server/http'
import { write } from '../../../../../../server/db'
import * as activities from '../../../../../../server/services/activities'

/** DELETE /activities/{id}/registrations/me: cancel */
export const DELETE = route(({ request, params }) => item(write((db) => activities.cancel(db, callerId(request), params.id))))
