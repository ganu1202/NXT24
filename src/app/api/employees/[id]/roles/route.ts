import { route, array, readBody, callerId, forbidden } from '../../../../../server/http'
import { read, write } from '../../../../../server/db'
import * as identity from '../../../../../server/services/identity'

/** GET /employees/{id}/roles (platform admin only) */
export const GET = route(({ request, params }) =>
  array(
    read((db) => {
      if (!identity.isAdmin(db, callerId(request))) throw forbidden('Only a platform admin can read roles')
      identity.requireEmployee(db, params.id)
      return identity.rolesOf(db, params.id).map((role_code) => ({ employee_id: params.id, role_code }))
    }),
  ),
)

/** PUT /employees/{id}/roles  { "role_codes": ["EMPLOYEE", "PLATFORM_ADMIN"] } */
export const PUT = route(async ({ request, params }) => {
  const body = await readBody(request)
  return array(write((db) => identity.setRoles(db, callerId(request), params.id, body.role_codes)))
})
