import { route, item, callerId } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as activities from '../../../../../server/services/activities'

/** POST /activities/{id}/registrations: register */
export const POST = route(({ request, params }) => item(write((db) => activities.register(db, callerId(request), params.id)), 201))
