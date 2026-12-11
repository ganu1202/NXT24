import { route, item, readBody, callerId } from '../../../../../../../server/http'
import { write } from '../../../../../../../server/db'
import * as activities from '../../../../../../../server/services/activities'

/** POST /activities/{id}/registrations/{employee_id}/attendance  { "attended": true } (organiser only) */
export const POST = route(async ({ request, params }) => {
  const body = await readBody(request)
  return item(write((db) => activities.recordAttendance(db, callerId(request), params.id, params.employee_id, body.attended)))
})
