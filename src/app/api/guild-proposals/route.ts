import { route, item, paged, readBody, callerId } from '../../../server/http'
import { read, write } from '../../../server/db'
import * as guilds from '../../../server/services/guilds'

/** GET /guild-proposals: yours (admins see all) */
export const GET = route(({ request, url }) => paged(read((db) => guilds.listProposals(db, callerId(request))), url))

/** POST /guild-proposals */
export const POST = route(async ({ request }) => {
  const body = await readBody(request)
  return item(write((db) => guilds.createProposal(db, callerId(request), body)), 201)
})
