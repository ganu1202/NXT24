import asyncio
import json
import logging
import time
import urllib.error
import urllib.request
import uuid

from aws_sdk_bedrock_runtime.aio.client import AsyncBedrockRuntimeClient
from aws_sdk_bedrock_runtime.aio.config import AsyncBedrockRuntimeConfig
from aws_sdk_bedrock_runtime.models import (
    BidirectionalInputPayloadPart,
    InvokeModelWithBidirectionalStreamInputChunk,
    InvokeModelWithBidirectionalStreamOperationInput,
)
from s2s_events import S2sEvent
from smithy_aws_core.aio.identity.chain import AsyncIdentityChain
from smithy_aws_core.identity.components import AWSCredentialsIdentity
from smithy_http.aio.crt import AWSCRTHTTPClient

logger = logging.getLogger(__name__)

# Same contract growsphere-ui's own src/server/services/agentcore.ts uses to
# reach the GrowSphereBuddy orchestrator: a plain POST of
# {employee_id, agent_id, prompt} -> {reply, ...}. Local dev default matches
# `agentcore dev -p 8090`; deployed, point AGENTCORE_URL at the runtime's
# invocation endpoint, exactly as that file's own comment describes.
import os

AGENTCORE_URL = os.getenv("AGENTCORE_URL", "http://127.0.0.1:8090/invocations")


class S2sSessionManager:
    """Manages bidirectional streaming with AWS Bedrock using asyncio.

    Unlike FormsVoiceAgent's session manager, this one carries no domain
    tool logic of its own -- its single tool (ask_grow_sphere_buddy) is a
    thin relay to the already-deployed GrowSphereBuddy orchestrator, so the
    whole relation catalogue, guardrails and privacy scoping buddyagent.py
    already enforces apply unchanged. Nova Sonic only owns the audio.
    """

    def __init__(self, region, model_id):
        self.model_id = model_id
        self.region = region

        self.audio_input_queue = asyncio.Queue(maxsize=100)
        self.output_queue = asyncio.Queue(maxsize=200)

        self.audio_task = None
        self.response_task = None
        self.stream = None
        self.is_active = False
        self.bedrock_client = None

        self.prompt_name = None
        self.content_name = None
        self.audio_content_name = None
        self.toolUseContent = ""
        self.toolUseId = ""
        self.toolName = ""

        # Who this voice session speaks for, and which GrowSphereBuddy
        # conversation its text turns belong to -- set by main.py from the
        # client's clientConfig event, read by _tool_ask_buddy below.
        self.employee_id: str | None = None
        self.conversation_id: str | None = None

        self.tool_processing_tasks = set()

    async def _initialize_client(self):
        transport = AWSCRTHTTPClient()
        chain = await AsyncIdentityChain.create(
            AWSCredentialsIdentity, region_override=self.region, http_client=transport
        )
        async with asyncio.timeout(15):
            await chain.get_identity(properties={})
        config = await AsyncBedrockRuntimeConfig.resolve(
            region=self.region, transport=transport, aws_credentials_identity_resolver=chain
        )
        self.bedrock_client = AsyncBedrockRuntimeClient(config)

    def reset_session_state(self):
        for task in list(self.tool_processing_tasks):
            if not task.done():
                task.cancel()
        self.tool_processing_tasks.clear()

        while not self.audio_input_queue.empty():
            try:
                self.audio_input_queue.get_nowait()
            except asyncio.QueueEmpty:
                break
        while not self.output_queue.empty():
            try:
                self.output_queue.get_nowait()
            except asyncio.QueueEmpty:
                break

        self.toolUseContent = ""
        self.toolUseId = ""
        self.toolName = ""
        self.prompt_name = None
        self.content_name = None
        self.audio_content_name = None

    async def initialize_stream(self):
        try:
            if not self.bedrock_client:
                await self._initialize_client()
        except Exception:
            self.is_active = False
            logger.error("Failed to initialize Bedrock client")
            raise

        try:
            async with asyncio.timeout(30):
                self.stream = await self.bedrock_client.invoke_model_with_bidirectional_stream(
                    InvokeModelWithBidirectionalStreamOperationInput(model_id=self.model_id)
                )
            self.is_active = True
            self.response_task = asyncio.create_task(self._process_responses())
            self.audio_task = asyncio.create_task(self._process_audio_input())
            await asyncio.sleep(0.1)
            logger.info("Stream initialized successfully")
            return self
        except Exception:
            self.is_active = False
            await self.bedrock_client.close()
            self.bedrock_client = None
            logger.error("Failed to initialize stream.")
            raise

    async def send_raw_event(self, event_data):
        try:
            if not self.stream or not self.is_active:
                logger.warning("Stream not initialized or closed")
                return
            event_json = json.dumps(event_data)
            event = InvokeModelWithBidirectionalStreamInputChunk(
                value=BidirectionalInputPayloadPart(bytes_=event_json.encode("utf-8"))
            )
            await self.stream.input_stream.send(event)
            if "sessionEnd" in event_data["event"]:
                await self.close()
        except Exception:
            logger.error("Error sending event to Bedrock")

    async def _process_audio_input(self):
        while self.is_active:
            try:
                data = await self.audio_input_queue.get()
                prompt_name = data.get("prompt_name")
                content_name = data.get("content_name")
                audio_bytes = data.get("audio_bytes")
                if not audio_bytes or not prompt_name or not content_name:
                    logger.warning("Missing required audio data properties")
                    continue
                audio_event = S2sEvent.audio_input(
                    prompt_name,
                    content_name,
                    (audio_bytes.decode("utf-8") if isinstance(audio_bytes, bytes) else audio_bytes),
                )
                await self.send_raw_event(audio_event)
            except asyncio.CancelledError:
                break
            except Exception:
                logger.error("Error processing audio.")

    def add_audio_chunk(self, prompt_name, content_name, audio_data):
        try:
            self.audio_input_queue.put_nowait(
                {"prompt_name": prompt_name, "content_name": content_name, "audio_bytes": audio_data}
            )
        except asyncio.QueueFull:
            logger.warning("Audio input queue full, dropping audio chunk to prevent backpressure")

    async def _process_responses(self):
        while self.is_active:
            try:
                output = await self.stream.await_output()
                result = await output[1].receive()
                if result is None:
                    break
                if result.value and result.value.bytes_:
                    response_data = result.value.bytes_.decode("utf-8")
                    json_data = json.loads(response_data)
                    json_data["timestamp"] = int(time.time() * 1000)

                    if "event" in json_data:
                        event_name = next(iter(json_data["event"].keys()))

                        if event_name == "toolUse":
                            self.toolUseContent = json_data["event"]["toolUse"]
                            self.toolName = json_data["event"]["toolUse"]["toolName"]
                            self.toolUseId = json_data["event"]["toolUse"]["toolUseId"]
                            logger.info(f"Tool use detected: {self.toolName}, ID: {self.toolUseId}")
                        elif event_name == "contentEnd" and json_data["event"][event_name].get("type") == "TOOL":
                            prompt_name = json_data["event"]["contentEnd"].get("promptName")
                            task = asyncio.create_task(
                                self._handle_tool_processing(
                                    prompt_name, self.toolName, self.toolUseContent, self.toolUseId
                                )
                            )
                            self.tool_processing_tasks.add(task)
                            task.add_done_callback(self.tool_processing_tasks.discard)

                    try:
                        self.output_queue.put_nowait(json_data)
                    except asyncio.QueueFull:
                        logger.warning("Output queue full, dropping response to prevent backpressure")

            except json.JSONDecodeError as ex:
                logger.error(f"JSON decode error in _process_responses: {ex}")
                continue
            except StopAsyncIteration:
                logger.info("Bedrock stream has ended (StopAsyncIteration)")
                break
            except Exception as e:
                error_str = str(e)
                if "ValidationException" in error_str:
                    logger.error(f"Bedrock validation error: {error_str}")
                    await self.output_queue.put({"event": {"error": {"message": f"Validation error: {error_str}"}}})
                    continue
                logger.error("Bedrock receive failed (%s): %r", type(e).__name__, e)
                break

        logger.info("Bedrock response processing loop ended, closing stream")
        self.is_active = False
        await self.close()

    async def _handle_tool_processing(self, prompt_name, tool_name, tool_use_content, tool_use_id):
        try:
            logger.info(f"[Tool Processing] Starting: {tool_name} with ID: {tool_use_id}")
            toolResult = await self.processToolUse(tool_name, tool_use_content)
            logger.info(f"[Tool Processing] Completed: {tool_name}")

            toolContent = str(uuid.uuid4())
            tool_start_event = S2sEvent.content_start_tool(prompt_name, toolContent, tool_use_id)
            await self.send_raw_event(tool_start_event)
            tool_start_event_copy = tool_start_event.copy()
            tool_start_event_copy["timestamp"] = int(time.time() * 1000)
            await self.output_queue.put(tool_start_event_copy)

            content_json_string = json.dumps(toolResult) if isinstance(toolResult, dict) else toolResult
            tool_result_event = S2sEvent.text_input_tool(prompt_name, toolContent, content_json_string)
            await self.send_raw_event(tool_result_event)
            tool_result_event_copy = tool_result_event.copy()
            tool_result_event_copy["timestamp"] = int(time.time() * 1000)
            await self.output_queue.put(tool_result_event_copy)

            tool_content_end_event = S2sEvent.content_end(prompt_name, toolContent)
            await self.send_raw_event(tool_content_end_event)
            tool_content_end_event_copy = tool_content_end_event.copy()
            tool_content_end_event_copy["timestamp"] = int(time.time() * 1000)
            await self.output_queue.put(tool_content_end_event_copy)
        except Exception:
            logger.error("Tool processing failed")

    async def processToolUse(self, toolName, toolUseContent):
        toolName = toolName.lower()
        args = {}
        try:
            raw_content = toolUseContent.get("content")
            if raw_content:
                try:
                    args = json.loads(raw_content) if isinstance(raw_content, str) else raw_content
                except json.JSONDecodeError:
                    args = {}
            if not isinstance(args, dict):
                args = {}

            if toolName == "getdatetool":
                from datetime import UTC, datetime

                return {"result": datetime.now(UTC).strftime("%A, %Y-%m-%d %H:%M:%S") + " in UTC"}

            if toolName == "ask_grow_sphere_buddy":
                return await self._tool_ask_buddy(args.get("message", ""))

            return {"result": "no result found"}
        except Exception:
            logger.error("Tool invocation failed")
            return {"result": "An error occurred while asking GrowSphereBuddy."}

    async def _tool_ask_buddy(self, message: str) -> dict:
        if not message.strip():
            return {"error": "No question given."}
        if not self.employee_id:
            return {"error": "No employee identified for this voice session."}
        try:
            reply = await asyncio.to_thread(self._call_agentcore, message)
        except Exception:
            logger.error("GrowSphereBuddy call failed")
            return {"error": "GrowSphereBuddy is unavailable right now."}
        return {"result": reply}

    def _call_agentcore(self, message: str) -> str:
        body = json.dumps(
            {"employee_id": self.employee_id, "agent_id": "auto", "prompt": message}
        ).encode("utf-8")
        req = urllib.request.Request(
            AGENTCORE_URL, data=body, headers={"Content-Type": "application/json"}, method="POST"
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.URLError as ex:
            raise RuntimeError(f"agentcore invocation failed: {ex}") from ex
        return data.get("reply") or "I don't have an answer for that right now."

    async def close(self):
        if not self.stream and not self.bedrock_client:
            logger.debug("Stream already closed, skipping cleanup")
            return

        logger.info("Closing Bedrock stream and cleaning up resources")
        self.is_active = False

        for task in list(self.tool_processing_tasks):
            if not task.done():
                task.cancel()
        if self.tool_processing_tasks:
            await asyncio.gather(*self.tool_processing_tasks, return_exceptions=True)
        self.tool_processing_tasks.clear()

        while not self.audio_input_queue.empty():
            try:
                self.audio_input_queue.get_nowait()
            except asyncio.QueueEmpty:
                break
        while not self.output_queue.empty():
            try:
                self.output_queue.get_nowait()
            except asyncio.QueueEmpty:
                break

        self.toolUseContent = ""
        self.toolUseId = ""
        self.toolName = ""
        self.prompt_name = None
        self.content_name = None
        self.audio_content_name = None

        if self.stream:
            try:
                await self.stream.input_stream.close()
            except Exception as e:
                logger.debug(f"Error closing stream: {e}")

        if self.audio_task:
            self.audio_task.cancel()
            await asyncio.gather(self.audio_task, return_exceptions=True)
            self.audio_task = None

        if self.response_task and not self.response_task.done():
            self.response_task.cancel()
            try:
                await self.response_task
            except asyncio.CancelledError:
                pass

        self.stream = None
        self.response_task = None
        if self.bedrock_client:
            await self.bedrock_client.close()
            self.bedrock_client = None

        logger.info("Bedrock stream closed successfully")
