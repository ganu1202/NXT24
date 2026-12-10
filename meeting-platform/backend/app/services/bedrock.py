import json

import boto3

from app.config import settings

MODEL_ID = "us.anthropic.claude-sonnet-5-5"

_runtime = boto3.client("bedrock-runtime", region_name=settings.aws_region)

SYSTEM_PROMPT = (
    "You are a meeting-notes assistant. Given a raw meeting transcript or notes, "
    "produce a concise summary, a list of action items, formal minutes of meeting (MOM), "
    "and clear next steps. Respond with ONLY a JSON object with exactly these keys: "
    '"summary", "action_items", "minutes_of_meeting", "next_steps". '
    "\"action_items\" and \"next_steps\" should be newline-separated bullet strings. "
    "No markdown fences, no extra commentary."
)


def generate_meeting_summary(transcript: str) -> dict:
    response = _runtime.converse(
        modelId=MODEL_ID,
        system=[{"text": SYSTEM_PROMPT}],
        messages=[{"role": "user", "content": [{"text": transcript}]}],
        inferenceConfig={"maxTokens": 2000},
    )
    text = response["output"]["message"]["content"][0]["text"].strip()

    if text.startswith("```"):
        text = text.strip("`")
        if text.startswith("json"):
            text = text[4:]

    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        data = {
            "summary": text,
            "action_items": "",
            "minutes_of_meeting": "",
            "next_steps": "",
        }

    return {
        "summary": data.get("summary", ""),
        "action_items": data.get("action_items", ""),
        "minutes_of_meeting": data.get("minutes_of_meeting", ""),
        "next_steps": data.get("next_steps", ""),
    }
