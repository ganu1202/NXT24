// Purpose: HTTP entry for /api/guild-requests; all logic lives in server/guildRequestsApi.ts.
import { handleGetGuildRequests, readRequestsFile } from '../../../../server/guildRequestsApi'

// Never cache: the reviewer edits the JSON file by hand and the app polls for changes.
export const dynamic = 'force-dynamic'

export async function GET() {
  const result = await handleGetGuildRequests(readRequestsFile)
  return Response.json(result.body, { status: result.status })
}
