import { callerId, item, readBody, route } from '../../../../../../server/http'
import { write } from '../../../../../../server/db'
import * as community from '../../../../../../server/services/community'

/** PATCH /projects/{id}/members/{employee_id} */
export const PATCH = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => community.decideMember(db, me, params.id, params.employee_id, body)))
})
