import json
import urllib.error
import urllib.request

import boto3

from app.config import settings

MODEL_ID = "us.anthropic.claude-sonnet-5-5"

SYSTEM_PROMPT = (
    "You are a meeting-notes assistant. Given a raw meeting transcript or notes, "
    "produce a concise summary, a list of action items, formal minutes of meeting (MOM), "
    "and clear next steps. Respond with ONLY a JSON object with exactly these keys: "
    '"summary", "action_items", "minutes_of_meeting", "next_steps". '
    "\"action_items\" and \"next_steps\" should be newline-separated bullet strings. "
    "No markdown fences, no extra commentary."
)


def _parse(text: str) -> dict:
    text = text.strip()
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


def _via_agentcore(transcript: str) -> dict:
    """GrowSphereBuddy's own orchestrator (main.py `meeting_summary` skill):
    same resolved model/provider as the chat agents, one place that owns
    model credentials, instead of a second ad hoc Bedrock client here."""
    req = urllib.request.Request(
        settings.agentcore_url,
        data=json.dumps({"meeting_summary": {"transcript": transcript}}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read())
    return {
        "summary": data.get("summary", ""),
        "action_items": data.get("action_items", ""),
        "minutes_of_meeting": data.get("minutes_of_meeting", ""),
        "next_steps": data.get("next_steps", ""),
    }


def _via_bedrock_direct(transcript: str) -> dict:
    """Fallback if the AgentCore runtime isn't reachable (e.g. local dev
    without `agentcore dev` running) -- same model, called directly."""
    runtime = boto3.client("bedrock-runtime", region_name=settings.aws_region)
    response = runtime.converse(
        modelId=MODEL_ID,
        system=[{"text": SYSTEM_PROMPT}],
        messages=[{"role": "user", "content": [{"text": transcript}]}],
        inferenceConfig={"maxTokens": 2000},
    )
    return _parse(response["output"]["message"]["content"][0]["text"])


def generate_meeting_summary(transcript: str) -> dict:
    try:
        return _via_agentcore(transcript)
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return _via_bedrock_direct(transcript)
