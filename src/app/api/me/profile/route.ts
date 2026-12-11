import { route, item, readBody, callerId } from '../../../../server/http'
import { write } from '../../../../server/db'
import * as identity from '../../../../server/services/identity'

/** PATCH /me/profile */
export const PATCH = route(async ({ request }) => {
  const body = await readBody(request)
  return item(write((db) => identity.updateProfile(db, callerId(request), body)))
})
