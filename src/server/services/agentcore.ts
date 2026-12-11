/**
 * Bridge to the GrowSphereBuddy AgentCore runtime: one process, one
 * `/invocations` contract, that routes to buddy/guild/activity by
 * `agent_id` (see GrowSphereBuddy/app/GrowSphereBuddy/main.py). Local dev
 * default matches `agentcore dev -p 8090`; deployed, point
 * AGENTCORE_URL at the runtime's invocation endpoint.
 */
const AGENTCORE_URL = process.env.AGENTCORE_URL || 'http://127.0.0.1:8090/invocations'

export type AgentReply = {
  reply: string
  used_tools?: string[]
  proposed?: unknown[]
  personalised?: boolean
  agent_id?: string
}

export async function askAgent(employeeId: string, agentId: string, prompt: string): Promise<AgentReply> {
  const res = await fetch(AGENTCORE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employee_id: employeeId, agent_id: agentId, prompt }),
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) throw new Error(`agentcore invocation failed: ${res.status}`)
  return (await res.json()) as AgentReply
}
