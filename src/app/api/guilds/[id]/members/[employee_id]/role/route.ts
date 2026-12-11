import { route, item, readBody, callerId } from '../../../../../../../server/http'
import { write } from '../../../../../../../server/db'
import * as guilds from '../../../../../../../server/services/guilds'

/** PUT /guilds/{id}/members/{employee_id}/role  { "role_code": "DRIVER" } */
export const PUT = route(async ({ request, params }) => {
  const body = await readBody(request)
  return item(write((db) => guilds.setMemberRole(db, callerId(request), params.id, params.employee_id, body.role_code)))
})
