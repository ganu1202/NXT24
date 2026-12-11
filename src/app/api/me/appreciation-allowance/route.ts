import { callerId, item, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as connect from '../../../../server/services/connect'

/** GET /me/appreciation-allowance */
export const GET = route(({ request }) => {
  const me = callerId(request)
  return item(read((db) => connect.myAllowance(db, me)))
})
