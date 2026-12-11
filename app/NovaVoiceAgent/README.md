# NovaVoiceAgent

A WebSocket AgentCore Runtime that gives the main Nova chat companion a
real Amazon Nova Sonic speech-to-speech voice, instead of the browser's
local Web Speech API.

## How it fits together

```
browser mic  -->  NovaVoiceAgent (this app)  -->  Bedrock Nova Sonic
                        |    ^
          ask_grow_sphere_buddy tool
                        v    |
              GrowSphereBuddy orchestrator (/invocations)
                        |
          buddyagent / guild / activity / forms / ...
```

This app owns only the audio: capturing the employee's speech, turning it
into text, and speaking Nova Sonic's reply back. It carries **no domain
knowledge of its own** -- its one tool, `ask_grow_sphere_buddy`, is a thin
HTTP relay to the already-deployed GrowSphereBuddy orchestrator (the same
`/invocations` contract growsphere-ui's own `src/server/services/
agentcore.ts` uses). Every guardrail, privacy scope and relation
GrowSphereBuddy already enforces in `buddyagent.py` applies unchanged --
this agent only ever repeats what that call returns, in a warm,
consultative voice.

## Protocol

Same Nova Sonic S2S event protocol as `FormsVoiceAgent`
(`sessionStart` / `promptStart` / `contentStart` / `audioInput` /
`contentEnd` / `promptEnd` / `sessionEnd`), plus one addition: the client
sends a `clientConfig` event right after connecting, before `sessionStart`,
naming which employee this voice session speaks for:

```json
{"event": {"clientConfig": {"employeeId": "emp-alex-morgan"}}}
```

This is handled entirely in `main.py` -- it is never forwarded to Bedrock.

## Running locally

```bash
cd app/NovaVoiceAgent
uv venv && source .venv/bin/activate
uv pip install -e .
agentcore dev -p 8092
```

Point `AGENTCORE_URL` at wherever the GrowSphereBuddy orchestrator is
reachable (defaults to `http://127.0.0.1:8090/invocations`, matching
`agentcore dev -p 8090` for that project).

## Voice

Set in `s2s_events.py`'s `DEFAULT_AUDIO_OUTPUT_CONFIG["voiceId"]`. Nova
Sonic v1's available voices (there is no English-India option):

| Language | Feminine | Masculine |
|---|---|---|
| English (US) | tiffany | matthew |
| English (GB) | amy | -- |
| French | ambre | florian |
| Italian | beatrice | lorenzo |
| German | greta | lennart |
| Spanish | lupe | carlos |
