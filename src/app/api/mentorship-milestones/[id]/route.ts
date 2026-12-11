import { callerId, item, readBody, route } from '../../../../server/http'
import { write } from '../../../../server/db'
import * as community from '../../../../server/services/community'

/** PATCH /mentorship-milestones/{id} */
export const PATCH = route(async ({ request, params }) => {
  const me = callerId(request)
  const body = await readBody(request)
  return item(write((db) => community.updateMentorshipMilestone(db, me, params.id, body)))
})
