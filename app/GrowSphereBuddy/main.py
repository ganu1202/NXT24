import asyncio
import os

import boto3
from boto3.dynamodb.conditions import Key
from bedrock_agentcore.identity.auth import requires_api_key
from bedrock_agentcore.runtime import BedrockAgentCoreApp
from opentelemetry.instrumentation.langchain import LangchainInstrumentor

LangchainInstrumentor().instrument()

app = BedrockAgentCoreApp()
log = app.logger

# Long-term semantic memory: facts the agent should recall about an employee
# across sessions, independent of the per-turn transcript buddyagent.py
# already keeps in Postgres. Kept outside buddyagent.py so its tool-count
# self-tests (--selftest asserts an exact 4-tool set) stay unaffected.
_memory_table = boto3.resource("dynamodb").Table("growsphere-buddy-memory")


def recall_memory(employee_id: str) -> list[dict]:
    resp = _memory_table.query(KeyConditionExpression=Key("employee_id").eq(employee_id))
    return resp.get("Items", [])


def remember_fact(employee_id: str, key: str, value: str) -> None:
    _memory_table.put_item(Item={"employee_id": employee_id, "memory_key": key, "value": value})

# buddyagent.py resolves its DB connection and its model provider (Bedrock
# primary, OpenRouter secondary -- see PROVIDERS/resolve_provider() in that
# file) at IMPORT time, reading os.environ. So the two secrets have to land
# in os.environ *before* `import buddyagent` runs, not after. They come from
# AgentCore's credential provider (registered via `agentcore add credential`)
# rather than any file, and the import itself is deferred into this lazy
# singleton so the fetch only happens once per warm container, on first
# invocation -- not at cold-start module load, before a request context
# exists.
_buddy_module = None
_init_lock = asyncio.Lock()


@requires_api_key(provider_name="GrowSphereDB")
async def _fetch_database_url(*, api_key: str) -> str:
    return api_key


@requires_api_key(provider_name="OpenRouterKey")
async def _fetch_openrouter_key(*, api_key: str) -> str:
    return api_key


async def _ensure_buddy_module():
    global _buddy_module
    if _buddy_module is not None:
        return _buddy_module
    async with _init_lock:
        if _buddy_module is not None:
            return _buddy_module
        os.environ.setdefault("DATABASE_URL", await _fetch_database_url())
        os.environ.setdefault("OPENROUTER_API_KEY", await _fetch_openrouter_key())
        # Bedrock primary, OpenRouter secondary: buddyagent's own
        # resolve_provider() already tries bedrock first and falls back to
        # openrouter only if Bedrock has no usable credentials. Bedrock
        # credentials here come from this runtime's execution role via the
        # standard boto3 chain -- no key needed.
        os.environ.setdefault("BUDDY_LLM_PROVIDER", "bedrock")
        import buddyagent  # noqa: PLC0415 -- deliberately deferred, see above

        _buddy_module = buddyagent
        return _buddy_module


@app.entrypoint
async def invoke(payload, context):
    employee_id = payload.get("employee_id")
    if not employee_id:
        raise ValueError("payload must include 'employee_id'")

    # Explicit write path for long-term memory, e.g. {"employee_id": "...",
    # "remember": {"key": "prefers_async_standups", "value": "true"}}.
    # Separate from the chat path so callers (or another agent, later) can
    # write a fact without round-tripping it through a chat turn.
    remember = payload.get("remember")
    if remember:
        remember_fact(employee_id, remember["key"], remember["value"])
        return {"remembered": remember["key"]}

    prompt = payload.get("prompt", "")
    if not isinstance(prompt, str):
        raise ValueError("prompt must be a string")

    facts = recall_memory(employee_id)
    if facts:
        facts_text = "; ".join(f"{f['memory_key']}: {f['value']}" for f in facts)
        prompt = f"[Known about this person from prior sessions: {facts_text}]\n\n{prompt}"

    buddyagent = await _ensure_buddy_module()
    log.info(f"Buddy invoke: employee_id={employee_id!r}")

    async with buddyagent.Buddy(employee_id) as buddy:
        result = await buddy.ask(prompt)

    log.info(f"Buddy reply: {result.get('reply', '')[:200]!r}")
    return result


if __name__ == "__main__":
    app.run()
