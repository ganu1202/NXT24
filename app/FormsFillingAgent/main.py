import asyncio
import os

from bedrock_agentcore.identity.auth import requires_api_key
from bedrock_agentcore.runtime import BedrockAgentCoreApp
from opentelemetry.instrumentation.langchain import LangchainInstrumentor

LangchainInstrumentor().instrument()

app = BedrockAgentCoreApp()
log = app.logger

# formsagent.py (a copy of buddyagent.py's shared machinery, with its own
# AGENT block + a save_form_progress tool) resolves its DB connection and
# model provider at IMPORT time, reading os.environ. The two secrets have to
# land in os.environ before `import formsagent` runs, so the import is
# deferred into this lazy singleton -- fetched once per warm container, on
# first invocation, from AgentCore's credential provider rather than a file.
_forms_module = None
_init_lock = asyncio.Lock()


@requires_api_key(provider_name="GrowSphereDB")
async def _fetch_database_url(*, api_key: str) -> str:
    return api_key


@requires_api_key(provider_name="OpenRouterKey")
async def _fetch_openrouter_key(*, api_key: str) -> str:
    return api_key


async def _ensure_forms_module():
    global _forms_module
    if _forms_module is not None:
        return _forms_module
    async with _init_lock:
        if _forms_module is not None:
            return _forms_module
        os.environ.setdefault("DATABASE_URL", await _fetch_database_url())
        os.environ.setdefault("OPENROUTER_API_KEY", await _fetch_openrouter_key())
        # Bedrock primary, OpenRouter secondary -- same resolve_provider()
        # fallback as GrowSphereBuddy. Bedrock credentials come from this
        # runtime's execution role via the standard boto3 chain.
        os.environ.setdefault("BUDDY_LLM_PROVIDER", "bedrock")
        import formsagent  # noqa: PLC0415 -- deliberately deferred, see above

        _forms_module = formsagent
        return _forms_module


@app.entrypoint
async def invoke(payload, context):
    employee_id = payload.get("employee_id")
    if not employee_id:
        raise ValueError("payload must include 'employee_id'")
    prompt = payload.get("prompt", "")
    if not isinstance(prompt, str):
        raise ValueError("prompt must be a string")

    formsagent = await _ensure_forms_module()
    log.info(f"FormsFillingAgent invoke: employee_id={employee_id!r}")

    async with formsagent.Buddy(employee_id) as agent:
        result = await agent.ask(prompt)

    log.info(f"FormsFillingAgent reply: {result.get('reply', '')[:200]!r}")
    return result


if __name__ == "__main__":
    app.run()
