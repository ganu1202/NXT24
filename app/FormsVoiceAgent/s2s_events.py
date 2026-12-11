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

    DEFAULT_SYSTEM_PROMPT = (
        "You are a friendly voice assistant that helps employees fill out company forms "
        "naturally, one question at a time, instead of them having to do it themselves on a web page. "
        "Keep responses short, generally one or two sentences, and speak casually, not like a web form. "
        "Start by finding out who you're speaking with (identify_employee), then tell them what forms "
        "they have pending (list_my_forms). When they want to fill one out, start_form, then ask the "
        "returned fields one at a time in natural language — never read out field names or JSON. After "
        "each answer, call save_form_answer before asking the next question. Once every required field "
        "is answered, confirm the summary with them before calling submit_form. If they want to stop and "
        "resume later, that's fine — progress is saved automatically."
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
                    "name": "identify_employee",
                    "description": "Look up the employee you're speaking with by name or email, and return the forms assigned to them. Call this first, before anything else.",
                    "inputSchema": {
                        "json": """{
                            "type": "object",
                            "properties": {"name_or_email": {"type": "string", "description": "The employee's full name or email as they said it"}},
                            "required": ["name_or_email"]
                        }"""
                    },
                }
            },
            {
                "toolSpec": {
                    "name": "list_my_forms",
                    "description": "List the forms currently assigned to the identified employee, with status and due dates.",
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
                    "name": "start_form",
                    "description": "Begin (or resume) filling out a specific form for the identified employee. Returns the list of fields to ask about, in order, plus any answers already saved from a previous session.",
                    "inputSchema": {
                        "json": """{
                            "type": "object",
                            "properties": {"form_title": {"type": "string", "description": "The form's title, or close enough to match it, e.g. 'hackathon review'"}},
                            "required": ["form_title"]
                        }"""
                    },
                }
            },
            {
                "toolSpec": {
                    "name": "save_form_answer",
                    "description": "Save the employee's answer for one field of the form currently in progress. Call this right after they answer each question.",
                    "inputSchema": {
                        "json": """{
                            "type": "object",
                            "properties": {
                                "field_name": {"type": "string", "description": "The exact field name from start_form's field list"},
                                "value": {"description": "The employee's answer, converted to the field's type (number, boolean, or text)"}
                            },
                            "required": ["field_name", "value"]
                        }"""
                    },
                }
            },
            {
                "toolSpec": {
                    "name": "submit_form",
                    "description": "Submit the form currently in progress once all required fields are answered and the employee has confirmed the summary.",
                    "inputSchema": {
                        "json": """{
                            "type": "object",
                            "properties": {},
                            "required": []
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
                    # "role": "TOOL"
                }
            }
        }

    @staticmethod
    def prompt_end(prompt_name):
        return {"event": {"promptEnd": {"promptName": prompt_name}}}

    @staticmethod
    def session_end():
        return {"event": {"sessionEnd": {}}}
