/**
 * Browser-side bridge from Nova to the schema-shaped Copilot API
 * (src/app/api/conversations), which in turn asks the real GrowSphereBuddy
 * AgentCore runtime (see src/server/services/agentcore.ts). Kept separate
 * from Nova.tsx's own scripted `routeRequest` fallback: that one still runs
 * when this fetch fails, e.g. the orchestrator isn't running locally.
 */
export type AgentContextType = string | undefined;

/** Which AGENT-ROUTES.md agent_id this page context maps to. "auto" lets the
 * orchestrator itself pick, based on the prompt. */
function agentIdFor(contextType: AgentContextType): string {
  if (contextType === "guild" || contextType === "lesson" || contextType === "course") return "guild";
  if (contextType === "events") return "activity";
  return "auto";
}

export async function askAgent(
  employeeId: string,
  contextType: AgentContextType,
  prompt: string,
  conversationId: string | null,
): Promise<{ text: string; conversationId: string }> {
  const headers = { "Content-Type": "application/json", "x-employee-id": employeeId };
  let id = conversationId;
  if (!id) {
    const created = await fetch("/api/conversations", {
      method: "POST",
      headers,
      body: JSON.stringify({
        agent_id: agentIdFor(contextType),
        title: prompt.slice(0, 46),
        context: { source: "Nova" },
      }),
    });
    if (!created.ok) throw new Error(`conversation create failed: ${created.status}`);
    const { data } = await created.json();
    id = data.id as string;
  }
  const sent = await fetch(`/api/conversations/${id}/messages`, {
    method: "POST",
    headers,
    body: JSON.stringify({ body: prompt }),
  });
  if (!sent.ok) throw new Error(`message send failed: ${sent.status}`);
  const { data } = await sent.json();
  return { text: (data.reply?.body as string) || "", conversationId: id };
}
