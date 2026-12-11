import { callerId, item, route } from '../../../../../server/http'
import { write } from '../../../../../server/db'
import * as connect from '../../../../../server/services/connect'

/** POST /form-assignments/{id}/submission */
export const POST = route(({ request, params }) => {
  const me = callerId(request)
  return item(write((db) => connect.submitForm(db, me, params.id)), 201)
})
