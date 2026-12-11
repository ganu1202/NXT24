import asyncio
import json
import os

from bedrock_agentcore.runtime import BedrockAgentCoreApp
from s2s_session_manager import S2sSessionManager

app = BedrockAgentCoreApp()
log = app.logger


def _split_large_event(response, max_size=10000):
    """Split an oversized Bedrock event (mainly audioOutput) into chunks the
    client can decode -- same approach as FormsVoiceAgent/main.py."""
    event = json.dumps(response)
    if len(event.encode("utf-8")) <= max_size:
        return [response]
    if "event" not in response:
        return [response]
    event_type = next(iter(response["event"].keys()))
    event_data = response["event"][event_type]
    if "content" not in event_data:
        return [response]

    content = event_data["content"]
    template = response.copy()
    template["event"] = {event_type: {**event_data, "content": ""}}
    overhead = len(json.dumps(template).encode("utf-8"))
    max_content_size = max_size - overhead - 100
    if event_type == "audioOutput":
        max_content_size = (max_content_size // 4) * 4

    chunks = []
    for i in range(0, len(content), max_content_size):
        chunk = response.copy()
        chunk["event"] = {event_type: {**event_data, "content": content[i:i + max_content_size]}}
        chunks.append(chunk)
    return chunks


async def _forward_responses(websocket, stream_manager):
    while True:
        response = await stream_manager.output_queue.get()
        for chunk in _split_large_event(response):
            await websocket.send_json(chunk)


@app.websocket
async def websocket_handler(websocket, context):
    """Relay the Nova Sonic S2S protocol between the browser client and
    Bedrock, same shape as FormsVoiceAgent/main.py's relay. The one addition:
    a client-only "clientConfig" event (sent once, right after connecting,
    before sessionStart) that carries which employee this voice session
    speaks for -- never forwarded to Bedrock, just stashed on the session
    manager for its ask_grow_sphere_buddy tool to use.
    """
    await websocket.accept()

    region = os.getenv("AWS_REGION", os.getenv("AWS_DEFAULT_REGION", "us-west-2"))
    stream_manager = None
    forward_task = None
    pending_employee_id = None

    try:
        while True:
            message = await websocket.receive_text()
            try:
                data = json.loads(message)
                if "body" in data:
                    data = json.loads(data["body"])
                if "event" not in data:
                    continue
                event_type = next(iter(data["event"].keys()))

                if event_type == "clientConfig":
                    pending_employee_id = data["event"]["clientConfig"].get("employeeId")
                    if stream_manager:
                        stream_manager.employee_id = pending_employee_id
                    continue

                if event_type == "sessionStart":
                    if stream_manager:
                        await stream_manager.close()
                    if forward_task and not forward_task.done():
                        forward_task.cancel()
                    stream_manager = S2sSessionManager(model_id="amazon.nova-2-sonic-v1:0", region=region)
                    stream_manager.employee_id = pending_employee_id
                    await stream_manager.initialize_stream()
                    forward_task = asyncio.create_task(_forward_responses(websocket, stream_manager))
                    await stream_manager.send_raw_event(data)
                    continue

                if event_type == "sessionEnd":
                    if stream_manager:
                        await stream_manager.close()
                        stream_manager = None
                    if forward_task and not forward_task.done():
                        forward_task.cancel()
                        forward_task = None
                    continue

                if not (stream_manager and stream_manager.is_active):
                    log.warning(f"Received {event_type} but no active stream manager")
                    continue

                if event_type == "promptStart":
                    stream_manager.prompt_name = data["event"]["promptStart"]["promptName"]
                elif event_type == "contentStart" and data["event"]["contentStart"].get("type") == "AUDIO":
                    stream_manager.audio_content_name = data["event"]["contentStart"]["contentName"]

                if event_type == "audioInput":
                    stream_manager.add_audio_chunk(
                        data["event"]["audioInput"]["promptName"],
                        data["event"]["audioInput"]["contentName"],
                        data["event"]["audioInput"]["content"],
                    )
                else:
                    await stream_manager.send_raw_event(data)

            except json.JSONDecodeError:
                log.warning("Invalid JSON on nova voice websocket")
            except Exception:
                log.exception("Error processing nova voice websocket message")

    except Exception:
        log.info("Nova voice websocket connection ended")
    finally:
        if stream_manager:
            await stream_manager.close()
        if forward_task and not forward_task.done():
            forward_task.cancel()
        try:
            await websocket.close()
        except Exception:
            pass


if __name__ == "__main__":
    app.run()
