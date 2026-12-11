class S2sEvent:
    # Default configuration values
    DEFAULT_INFER_CONFIG = {"maxTokens": 1024, "topP": 0.95, "temperature": 0.7}

    DEFAULT_AUDIO_INPUT_CONFIG = {
        "mediaType": "audio/lpcm",
        "sampleRateHertz": 16000,
        "sampleSizeBits": 16,
        "channelCount": 1,
        "audioType": "SPEECH",
        "encoding": "base64",
    }
    DEFAULT_AUDIO_OUTPUT_CONFIG = {
        "mediaType": "audio/lpcm",
        "sampleRateHertz": 24000,
        "sampleSizeBits": 16,
        "channelCount": 1,
        "voiceId": "tiffany",
        "encoding": "base64",
        "audioType": "SPEECH",
    }

    # Nova's own persona: a consultative, HR-colleague register -- warm,
    # measured, and willing to say "let me check" rather than guess. The
    # single ask_grow_sphere_buddy tool is the only source of real facts;
    # everything GrowSphereBuddy itself already enforces (guardrails,
    # privacy scoping, escalation routing) stays intact because this agent
    # only ever repeats what that tool returns, in its own spoken voice.
    DEFAULT_SYSTEM_PROMPT = (
        "You are Nova, a consultative colleague inside DGS -- think of the tone of an "
        "experienced, approachable HR business partner: warm, measured, and genuinely "
        "curious about the person you're talking to, never salesy or chirpy. "
        "You have exactly one source of truth and one way to act: the ask_grow_sphere_buddy "
        "tool. Call it for every question that needs a real fact -- Guilds, courses, people, "
        "events, forms, recognition, workplace information, anything specific to this person "
        "or the organisation. It can also DO things on this person's behalf, not just answer "
        "questions -- sending a WhatsApp or email reminder/nudge about upcoming activities, "
        "registering for an event, proposing recognition, and more. Never say you can't send "
        "a message, set up a reminder, or take an action before calling the tool to find out "
        "-- always try the tool first, in the employee's own words. Speak its returned text "
        "back in your own natural, conversational words; don't read it out verbatim like a "
        "script, and don't add facts it didn't give you. If it declines something or names a "
        "human route, keep that substance exactly -- just say it warmly and in your own "
        "phrasing. Keep turns short: one or two sentences, then pause so they can respond. "
        "Only small talk (greetings, thanks, 'how are you') doesn't need the tool. If asked "
        "how you know who they are, or how the routing/system works, answer plainly: you're "
        "told their real name, role and team from the company directory when they log in, "
        "and every question is classified by meaning (not a fixed script) to the GrowSphere "
        "specialist that handles it -- Guilds, activities/reminders, forms, recognition, "
        "introductions, or general company questions."
    )

    DEFAULT_TOOL_CONFIG = {
        "tools": [
            {
                "toolSpec": {
                    "name": "getDateTool",
                    "description": "get information about the current day",
                    "inputSchema": {
                        "json": """{
                            "type": "object",
                            "properties": {},
                            "required": []
                        }"""
                    },
                }
            },
            {
                "toolSpec": {
                    "name": "ask_grow_sphere_buddy",
                    "description": (
                        "Ask the GrowSphereBuddy agent anything specific to this "
                        "employee or the organisation -- Guilds, learning, people, "
                        "events, forms, recognition, workplace policy. This is your "
                        "only source of real facts; call it for every substantive "
                        "question before answering."
                    ),
                    "inputSchema": {
                        "json": """{
                            "type": "object",
                            "properties": {"message": {"type": "string", "description": "The employee's question, in their own words"}},
                            "required": ["message"]
                        }"""
                    },
                }
            },
        ]
    }

    @staticmethod
    def session_start(inference_config=DEFAULT_INFER_CONFIG):
        return {"event": {"sessionStart": {"inferenceConfiguration": inference_config}}}

    @staticmethod
    def prompt_start(
        prompt_name,
        audio_output_config=DEFAULT_AUDIO_OUTPUT_CONFIG,
        tool_config=DEFAULT_TOOL_CONFIG,
    ):
        return {
            "event": {
                "promptStart": {
                    "promptName": prompt_name,
                    "textOutputConfiguration": {"mediaType": "text/plain"},
                    "audioOutputConfiguration": audio_output_config,
                    "toolUseOutputConfiguration": {"mediaType": "application/json"},
                    "toolConfiguration": tool_config,
                }
            }
        }

    @staticmethod
    def content_start_text(prompt_name, content_name):
        return {
            "event": {
                "contentStart": {
                    "promptName": prompt_name,
                    "contentName": content_name,
                    "type": "TEXT",
                    "interactive": False,
                    "role": "SYSTEM",
                    "textInputConfiguration": {"mediaType": "text/plain"},
                }
            }
        }

    @staticmethod
    def text_input(prompt_name, content_name, system_prompt=DEFAULT_SYSTEM_PROMPT):
        return {
            "event": {
                "textInput": {
                    "promptName": prompt_name,
                    "contentName": content_name,
                    "content": system_prompt,
                }
            }
        }

    @staticmethod
    def content_end(prompt_name, content_name):
        return {"event": {"contentEnd": {"promptName": prompt_name, "contentName": content_name}}}

    @staticmethod
    def content_start_audio(prompt_name, content_name, audio_input_config=DEFAULT_AUDIO_INPUT_CONFIG):
        return {
            "event": {
                "contentStart": {
                    "promptName": prompt_name,
                    "contentName": content_name,
                    "type": "AUDIO",
                    "interactive": True,
                    "role": "USER",
                    "audioInputConfiguration": audio_input_config,
                }
            }
        }

    @staticmethod
    def audio_input(prompt_name, content_name, content):
        return {
            "event": {
                "audioInput": {
                    "promptName": prompt_name,
                    "contentName": content_name,
                    "content": content,
                }
            }
        }

    @staticmethod
    def content_start_tool(prompt_name, content_name, tool_use_id):
        return {
            "event": {
                "contentStart": {
                    "promptName": prompt_name,
                    "contentName": content_name,
                    "interactive": False,
                    "type": "TOOL",
                    "role": "TOOL",
                    "toolResultInputConfiguration": {
                        "toolUseId": tool_use_id,
                        "type": "TEXT",
                        "textInputConfiguration": {"mediaType": "text/plain"},
                    },
                }
            }
        }

    @staticmethod
    def text_input_tool(prompt_name, content_name, content):
        return {
            "event": {
                "toolResult": {
                    "promptName": prompt_name,
                    "contentName": content_name,
                    "content": content,
                }
            }
        }

    @staticmethod
    def prompt_end(prompt_name):
        return {"event": {"promptEnd": {"promptName": prompt_name}}}

    @staticmethod
    def session_end():
        return {"event": {"sessionEnd": {}}}
