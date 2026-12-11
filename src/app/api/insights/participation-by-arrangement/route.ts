import { NextResponse } from 'next/server'
import { callerId, route } from '../../../../server/http'
import { read } from '../../../../server/db'
import * as extras from '../../../../server/services/extras'

/** GET /insights/participation-by-arrangement. Groups under meta.min_group_size come back suppressed. */
export const GET = route(({ request }) => {
  const me = callerId(request)
  return NextResponse.json({ data: read((db) => extras.participationByArrangement(db, me)), meta: { min_group_size: extras.MIN_GROUP } })
})
