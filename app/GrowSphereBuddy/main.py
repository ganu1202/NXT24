import asyncio
import json
import os
import re

import boto3
from boto3.dynamodb.conditions import Key
from bedrock_agentcore.identity.auth import requires_api_key
from bedrock_agentcore.runtime import BedrockAgentCoreApp
from opentelemetry.instrumentation.langchain import LangchainInstrumentor

LangchainInstrumentor().instrument()

app = BedrockAgentCoreApp()
log = app.logger

# Long-term semantic memory: facts the agent should recall about an employee
# across sessions, independent of the per-turn transcript each agent module
# already keeps in Postgres.
_memory_table = boto3.resource("dynamodb").Table("growsphere-buddy-memory")


def recall_memory(employee_id: str) -> list[dict]:
    resp = _memory_table.query(KeyConditionExpression=Key("employee_id").eq(employee_id))
    return resp.get("Items", [])


def remember_fact(employee_id: str, key: str, value: str) -> None:
    _memory_table.put_item(Item={"employee_id": employee_id, "memory_key": key, "value": value})


# ---------------------------------------------------------------------------
# Orchestrator: one AgentCore runtime, one process, several agent personas.
#
# buddyagent.py / activityagent.py / guild_agent.py / formsagent.py /
# supportagent.py / connectionagent.py / recognitionagent.py are each a
# self-contained "copy and rewrite the AGENT block" file (see buddyagent's
# own RUN.md) that share one interface:
# `async with Module.Buddy(employee_id) as buddy: buddy.ask(msg)`.
# This file is the only thing that knows all of them exist and picks
# between them, so GrowSphere's UI only ever has to talk to one runtime.
#
# All eight agent ids in AGENT-ROUTES.md (auto, buddy, guild, support,
# forms, connection, activity, recognition) have a real module now.
# ---------------------------------------------------------------------------
_MODULES: dict[str, object] = {}
_init_lock = asyncio.Lock()

# agent_id -> module name, for every module this runtime can serve directly.
_MODULE_NAMES = {
    "buddy": "buddyagent",
    "activity": "activityagent",
    "guild": "guild_agent",
    "forms": "formsagent",
    "support": "supportagent",
    "connection": "connectionagent",
    "recognition": "recognitionagent",
}

# Keyword routing for agent_id="auto" (Nova / the floating companion), scored
# against each implemented agent's own domain so the match stays in sync with
# what that agent's AGENT["persona"] actually promises. A real deployment
# would ask an LLM to classify against `growsphere.agents.purpose`; this
# keyword table is the MVP version of the same idea -- cheap, deterministic,
# and easy to extend when a new agent module is added.
_AUTO_KEYWORDS = {
    "guild": ["guild", "chapter", "squad", "cohort", "course", "lesson",
              "challenge", "opportunity", "captain"],
    "activity": ["event", "activity", "register", "meetup", "attend",
                 "session", "workshop", "game room", "tea", "schedule",
                 "whatsapp", "notify", "notification", "remind", "reminder",
                 "nudge"],
    "forms": ["form", "survey", "nomination", "self-evaluation", "feedback"],
    "support": ["policy", "handbook", "how do i", "where can i find",
                "process", "documentation", "learning resources", "resources"],
    "connection": ["introduce", "introduction", "collaborator", "mentor",
                   "tea partner", "connect me", "find someone"],
    "recognition": ["recognise", "recognize", "appreciation", "kudos",
                     "thank", "shout out", "shoutout"],
}


@requires_api_key(provider_name="GrowSphereDB")
async def _fetch_database_url(*, api_key: str) -> str:
    return api_key


@requires_api_key(provider_name="OpenRouterKey")
async def _fetch_openrouter_key(*, api_key: str) -> str:
    return api_key


@requires_api_key(provider_name="GrowSphereNotify")
async def _fetch_notify_secrets(*, api_key: str) -> str:
    return api_key


# Which env var each field of the GrowSphereNotify JSON blob becomes. These
# are the bare (un-prefixed) names activityagent.py / guild_agent.py's own
# `_cfg(..., shared=True)` already looks for -- see their docstring: "SMTP_HOST
# is not something one agent should have its own value of."
_NOTIFY_ENV_MAP = {
    "smtp": {
        "host": "SMTP_HOST", "port": "SMTP_PORT", "user": "SMTP_USER",
        "password": "SMTP_PASSWORD", "from": "SMTP_FROM",
        "redirect_to": "SMTP_REDIRECT_TO", "max_per_run": "SMTP_MAX_PER_RUN",
    },
    "twilio": {
        "account_sid": "TWILIO_ACCOUNT_SID", "auth_token": "TWILIO_AUTH_TOKEN",
        "whatsapp_from": "TWILIO_WHATSAPP_FROM",
        "whatsapp_redirect_to": "WHATSAPP_REDIRECT_TO",
        "max_per_run": "TWILIO_MAX_PER_RUN",
    },
    "meta_whatsapp": {
        "phone_number_id": "META_WA_PHONE_NUMBER_ID", "token": "META_WA_TOKEN",
    },
}


async def _ensure_secrets() -> None:
    """Every module reads DATABASE_URL / OPENROUTER_API_KEY / BUDDY_LLM_PROVIDER
    (and activity/guild also read the SMTP/Twilio/Meta notification settings)
    from os.environ at import time, so the secrets have to land before the
    first `import buddyagent` (or activityagent, or guild_agent) runs -- not
    after. They come from AgentCore's credential providers (vault), fetched
    once per warm container on first invocation rather than at cold-start
    module load. Nothing here is ever read from a plaintext .env file.
    """
    os.environ.setdefault("DATABASE_URL", await _fetch_database_url())
    os.environ.setdefault("OPENROUTER_API_KEY", await _fetch_openrouter_key())
    os.environ.setdefault("BUDDY_LLM_PROVIDER", "bedrock")

    if "SMTP_HOST" not in os.environ:
        try:
            notify = json.loads(await _fetch_notify_secrets())
        except Exception:
            log.warning("GrowSphereNotify credential provider unavailable; "
                        "notification channels stay unconfigured")
            notify = {}
        for section, fields in _NOTIFY_ENV_MAP.items():
            for key, env_name in fields.items():
                value = notify.get(section, {}).get(key)
                if value is not None:
                    os.environ.setdefault(env_name, str(value))


async def _ensure_module(agent_id: str):
    """Lazily import the module backing `agent_id` and cache it. Every
    module falls back from its own ACTIVITY_/GUILD_/SUPPORT_/... prefixed
    env vars to the shared BUDDY_* ones (see each file's `_cfg` helper, or
    plain env lookups in the buddyagent-derived copies), so the secrets
    `_ensure_secrets` sets once are enough for all of them.
    """
    if agent_id in _MODULES:
        return _MODULES[agent_id]
    async with _init_lock:
        if agent_id in _MODULES:
            return _MODULES[agent_id]
        module_name = _MODULE_NAMES.get(agent_id)
        if module_name is None:
            raise ValueError(f"no module for agent_id={agent_id!r}")
        await _ensure_secrets()
        import importlib

        mod = importlib.import_module(module_name)
        _MODULES[agent_id] = mod
        return mod


def _route_by_keyword(prompt: str) -> str:
    """Deterministic fallback for `_route`: used when the LLM classifier
    call fails, times out, or returns something unusable -- so a Bedrock
    hiccup degrades routing quality instead of breaking it outright."""
    text = prompt.lower()
    # Word-boundary matching (with an optional trailing "s" for plurals):
    # plain substring containment let "tea" (the activity keyword for a
    # virtual tea meetup) match inside "teammate", and a bare \b...\b missed
    # "guilds" when the keyword is singular "guild".
    scores = {
        aid: sum(1 for kw in kws if re.search(rf"\b{re.escape(kw)}s?\b", text))
        for aid, kws in _AUTO_KEYWORDS.items()
    }
    best_id, best_score = max(scores.items(), key=lambda kv: kv[1])
    return best_id if best_score > 0 else "buddy"


# Natural-language domain descriptions for the LLM classifier below --
# deliberately not just the _AUTO_KEYWORDS lists, so a new phrasing that
# never uses one of those literal words (e.g. "can you whatsapp me" with no
# other keyword) still classifies correctly by meaning, not by string match.
_ROUTE_DOMAINS = {
    "guild": "Guilds/chapters: membership, captains, courses, lessons, challenges, cohorts, learning communities.",
    "activity": (
        "Events, activities, registering or attending a session/workshop/game room/tea meetup, "
        "schedules, and sending reminders or notifications about any of that -- WhatsApp, email, "
        "nudges. Anything that asks to notify, remind, or message the employee belongs here."
    ),
    "forms": "Forms, surveys, nominations, self-evaluations, feedback submissions.",
    "support": "Company policy, employee handbook, how-to/where-to-find questions, general process or documentation questions.",
    "connection": "Introductions, finding a mentor or collaborator, connecting with a colleague.",
    "recognition": "Giving recognition, appreciation, kudos, thanks or a shout-out to a colleague.",
    "buddy": "General conversation, questions about the employee's own profile/history, or anything that clearly isn't one of the above.",
}

_ROUTE_MODEL_ID = os.getenv("BUDDY_ROUTER_MODEL", "amazon.nova-micro-v1:0")
_bedrock_runtime = boto3.client("bedrock-runtime")


def _classify_with_llm(prompt: str) -> str | None:
    domain_list = "\n".join(f"- {aid}: {desc}" for aid, desc in _ROUTE_DOMAINS.items())
    system_text = (
        "Classify the employee's message into exactly one of these GrowSphere agent "
        f"domains, by meaning, not just keyword matching:\n{domain_list}\n\n"
        "Reply with ONLY the domain id, nothing else -- no punctuation, no explanation."
    )
    response = _bedrock_runtime.converse(
        modelId=_ROUTE_MODEL_ID,
        system=[{"text": system_text}],
        messages=[{"role": "user", "content": [{"text": prompt}]}],
        inferenceConfig={"maxTokens": 10, "temperature": 0},
    )
    text = response["output"]["message"]["content"][0]["text"].strip().lower()
    return text if text in _ROUTE_DOMAINS else None


async def _route(agent_id: str | None, prompt: str) -> str:
    agent_id = agent_id or "auto"
    if agent_id in _MODULE_NAMES:
        return agent_id
    if agent_id != "auto":
        return "buddy"

    try:
        async with asyncio.timeout(4):
            classified = await asyncio.to_thread(_classify_with_llm, prompt)
        if classified:
            return classified
    except Exception:
        log.warning("LLM auto-router call failed; falling back to keyword routing")
    return _route_by_keyword(prompt)


async def _ask(agent_id: str, employee_id: str, prompt: str) -> dict:
    mod = await _ensure_module(agent_id)
    async with mod.Buddy(employee_id) as buddy:
        return await buddy.ask(prompt)


# ---------------------------------------------------------------------------
# Meeting transcript summaries (meeting-platform). Not one of the eight
# AGENT-ROUTES.md agents -- it has no employee_id, no guild, no approval
# flow, just a transcript -- so it does not go through the routing/graph
# machinery above. It still goes through this same runtime and the same
# resolved model/provider (buddyagent.get_llm / resolve_provider) rather than
# a second, separately-configured Bedrock client, so there is exactly one
# place that owns model credentials and model choice.
# ---------------------------------------------------------------------------
_MEETING_SYSTEM_PROMPT = (
    "You are a meeting-notes assistant. Given a raw meeting transcript or "
    "notes, produce a concise summary, a list of action items, formal "
    "minutes of meeting (MOM), and clear next steps. Respond with ONLY a "
    "JSON object with exactly these keys: \"summary\", \"action_items\", "
    "\"minutes_of_meeting\", \"next_steps\". \"action_items\" and "
    "\"next_steps\" should be newline-separated bullet strings. No markdown "
    "fences, no extra commentary."
)


async def _summarize_meeting(transcript: str) -> dict:
    if not transcript.strip():
        raise ValueError("transcript must not be empty")
    buddyagent = await _ensure_module("buddy")
    from langchain_core.messages import HumanMessage, SystemMessage  # noqa: PLC0415

    llm = buddyagent.get_llm()
    response = await llm.ainvoke(
        [SystemMessage(content=_MEETING_SYSTEM_PROMPT), HumanMessage(content=transcript)]
    )
    text = buddyagent.message_text(response).strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.startswith("json"):
            text = text[4:]
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        data = {"summary": text, "action_items": "", "minutes_of_meeting": "", "next_steps": ""}
    return {
        "summary": data.get("summary", ""),
        "action_items": data.get("action_items", ""),
        "minutes_of_meeting": data.get("minutes_of_meeting", ""),
        "next_steps": data.get("next_steps", ""),
    }


@app.entrypoint
async def invoke(payload, context):
    # Meeting transcript summary: {"meeting_summary": {"transcript": "..."}}
    meeting_summary = payload.get("meeting_summary")
    if meeting_summary:
        transcript = meeting_summary.get("transcript", "")
        log.info(f"Meeting summary requested, transcript length={len(transcript)}")
        return await _summarize_meeting(transcript)

    employee_id = payload.get("employee_id")
    if not employee_id:
        raise ValueError("payload must include 'employee_id'")

    # Explicit write path for long-term memory, e.g. {"employee_id": "...",
    # "remember": {"key": "prefers_async_standups", "value": "true"}}.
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

    # `agent_id` is the hint the UI route already carries (AGENT-ROUTES.md
    # step 1: the `agent` query param, default "auto"). Auto still has to
    # pick a real module itself -- see `_route`.
    requested_agent_id = payload.get("agent_id")
    routed_agent_id = await _route(requested_agent_id, prompt)
    log.info(f"Buddy invoke: employee_id={employee_id!r} agent_id={requested_agent_id!r} -> {routed_agent_id!r}")

    try:
        result = await _ask(routed_agent_id, employee_id, prompt)
    except Exception as exc:
        # A stale/invalid employee_id (e.g. a browser still caching an old
        # id from before a persona dataset change) hits Postgres' foreign
        # key constraint on conversations.employee_id -- that's a caller
        # data problem, not an agent bug, so it gets a clear, actionable
        # reply instead of the raw 500 traceback it would otherwise crash
        # the whole invocation with ("GrowSphereBuddy having a moment").
        if type(exc).__name__ == "ForeignKeyViolation" and "employee_id" in str(exc):
            log.warning(f"Unknown employee_id={employee_id!r}: {exc}")
            return {
                "reply": (
                    "I don't recognize this employee id -- it isn't in the directory. "
                    "This usually means the app is caching an old login; "
                    "switching persona on the Settings page will fix it."
                ),
                "agent_id": routed_agent_id,
                "error": "unknown_employee_id",
            }
        raise

    log.info(f"Buddy reply: {result.get('reply', '')[:200]!r}")
    result["agent_id"] = routed_agent_id
    return result


if __name__ == "__main__":
    app.run()
