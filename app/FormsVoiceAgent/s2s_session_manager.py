import asyncio
import json
import logging
import time
import uuid
from datetime import UTC

from aws_sdk_bedrock_runtime.aio.client import AsyncBedrockRuntimeClient
from aws_sdk_bedrock_runtime.aio.config import AsyncBedrockRuntimeConfig
from aws_sdk_bedrock_runtime.models import (
    BidirectionalInputPayloadPart,
    InvokeModelWithBidirectionalStreamInputChunk,
    InvokeModelWithBidirectionalStreamOperationInput,
)
import growsphere_forms as forms_store
from s2s_events import S2sEvent
from smithy_aws_core.aio.identity.chain import AsyncIdentityChain
from smithy_aws_core.identity.components import AWSCredentialsIdentity
from smithy_http.aio.crt import AWSCRTHTTPClient

# Configure logging
logger = logging.getLogger(__name__)


class S2sSessionManager:
    """Manages bidirectional streaming with AWS Bedrock using asyncio"""

    def __init__(self, region, model_id):
        """Initialize the stream manager."""
        self.model_id = model_id
        self.region = region

        # Audio and output queues with size limits to prevent memory issues
        self.audio_input_queue = asyncio.Queue(maxsize=100)  # Limit to 100 audio chunks (~2-3 seconds of audio)
        self.output_queue = asyncio.Queue(maxsize=200)  # Larger output queue for responses

        self.audio_task = None
        self.response_task = None
        self.stream = None
        self.is_active = False
        self.bedrock_client = None

        # Session information
        self.prompt_name = None  # Will be set from frontend
        self.content_name = None  # Will be set from frontend
        self.audio_content_name = None  # Will be set from frontend
        self.toolUseContent = ""
        self.toolUseId = ""
        self.toolName = ""

        # Forms-agent state: the employee the current voice session is acting
        # on behalf of, and the form assignment they're currently filling in.
        self.current_employee = None
        self.current_assignment_id = None

        # Track active tool processing tasks
        self.tool_processing_tasks = set()

    async def _initialize_client(self):
        transport = AWSCRTHTTPClient()
        chain = await AsyncIdentityChain.create(
            AWSCredentialsIdentity, region_override=self.region, http_client=transport
        )
        # Resolve before opening the event stream: a failed signer must not leave the socket hanging.
        async with asyncio.timeout(15):
            await chain.get_identity(properties={})
        config = await AsyncBedrockRuntimeConfig.resolve(
            region=self.region, transport=transport, aws_credentials_identity_resolver=chain
        )
        self.bedrock_client = AsyncBedrockRuntimeClient(config)

    def reset_session_state(self):
        """Reset session state for a new session."""
        # Cancel any ongoing tool processing tasks
        for task in list(self.tool_processing_tasks):
            if not task.done():
                task.cancel()
        self.tool_processing_tasks.clear()

        # Clear queues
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

        # Reset tool use state
        self.toolUseContent = ""
        self.toolUseId = ""
        self.toolName = ""

        # Reset session information
        self.prompt_name = None
        self.content_name = None
        self.audio_content_name = None

    async def initialize_stream(self):
        """Initialize the bidirectional stream with Bedrock."""
        try:
            if not self.bedrock_client:
                await self._initialize_client()
        except Exception:
            self.is_active = False
            logger.error("Failed to initialize Bedrock client")
            raise

        try:
            # Initialize the stream
            async with asyncio.timeout(30):
                self.stream = await self.bedrock_client.invoke_model_with_bidirectional_stream(
                    InvokeModelWithBidirectionalStreamOperationInput(model_id=self.model_id)
                )
            self.is_active = True

            # Start listening for responses
            self.response_task = asyncio.create_task(self._process_responses())

            # Start processing audio input
            self.audio_task = asyncio.create_task(self._process_audio_input())

            # Wait a bit to ensure everything is set up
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
        """Send a raw event to the Bedrock stream."""
        try:
            if not self.stream or not self.is_active:
                logger.warning("Stream not initialized or closed")
                return

            event_json = json.dumps(event_data)
            # if "audioInput" not in event_data["event"]:
            #    print(event_json)
            event = InvokeModelWithBidirectionalStreamInputChunk(
                value=BidirectionalInputPayloadPart(bytes_=event_json.encode("utf-8"))
            )
            await self.stream.input_stream.send(event)

            # Close session
            if "sessionEnd" in event_data["event"]:
                await self.close()

        except Exception:
            logger.error("Error sending event to Bedrock")
            # Don't close the stream on send errors, let Bedrock handle it
            # The response processing loop will detect if the stream is broken

    async def _process_audio_input(self):
        """Process audio input from the queue and send to Bedrock."""
        while self.is_active:
            try:
                # Get audio data from the queue
                data = await self.audio_input_queue.get()

                # Extract data from the queue item
                prompt_name = data.get("prompt_name")
                content_name = data.get("content_name")
                audio_bytes = data.get("audio_bytes")

                if not audio_bytes or not prompt_name or not content_name:
                    logger.warning("Missing required audio data properties")
                    continue

                # Create the audio input event
                audio_event = S2sEvent.audio_input(
                    prompt_name,
                    content_name,
                    (audio_bytes.decode("utf-8") if isinstance(audio_bytes, bytes) else audio_bytes),
                )

                # Send the event
                await self.send_raw_event(audio_event)

            except asyncio.CancelledError:
                break
            except Exception:
                logger.error("Error processing audio.")

    def add_audio_chunk(self, prompt_name, content_name, audio_data):
        """Add an audio chunk to the queue."""
        # The audio_data is already a base64 string from the frontend
        try:
            self.audio_input_queue.put_nowait(
                {
                    "prompt_name": prompt_name,
                    "content_name": content_name,
                    "audio_bytes": audio_data,
                }
            )
        except asyncio.QueueFull:
            # Queue is full - drop this chunk to prevent backpressure
            # This is acceptable for real-time audio streaming
            logger.warning("Audio input queue full, dropping audio chunk to prevent backpressure")

    async def _process_responses(self):
        """Process incoming responses from Bedrock."""
        while self.is_active:
            try:
                output = await self.stream.await_output()
                result = await output[1].receive()

                if result is None:
                    break
                if result.value and result.value.bytes_:
                    response_data = result.value.bytes_.decode("utf-8")

                    json_data = json.loads(response_data)
                    json_data["timestamp"] = int(time.time() * 1000)  # Milliseconds since epoch

                    event_name = None
                    if "event" in json_data:
                        event_name = next(iter(json_data["event"].keys()))

                        # Log contentEnd events for debugging
                        if event_name == "contentEnd":
                            content_end_data = json_data["event"]["contentEnd"]
                            logger.debug(
                                f"Received contentEnd: type={content_end_data.get('type')}, stopReason={content_end_data.get('stopReason')}, role={content_end_data.get('role', 'N/A')}"
                            )

                        # Handle tool use detection
                        if event_name == "toolUse":
                            self.toolUseContent = json_data["event"]["toolUse"]
                            self.toolName = json_data["event"]["toolUse"]["toolName"]
                            self.toolUseId = json_data["event"]["toolUse"]["toolUseId"]
                            logger.info(f"Tool use detected: {self.toolName}, ID: {self.toolUseId}")

                        # Process tool use when content ends
                        elif event_name == "contentEnd" and json_data["event"][event_name].get("type") == "TOOL":
                            prompt_name = json_data["event"]["contentEnd"].get("promptName")
                            logger.debug("Starting tool processing in background")
                            # Process tool in background task to avoid blocking
                            task = asyncio.create_task(
                                self._handle_tool_processing(
                                    prompt_name,
                                    self.toolName,
                                    self.toolUseContent,
                                    self.toolUseId,
                                )
                            )
                            self.tool_processing_tasks.add(task)
                            task.add_done_callback(self.tool_processing_tasks.discard)

                    # Put the response in the output queue for forwarding to the frontend
                    try:
                        # Use put_nowait to avoid blocking, but handle queue full gracefully
                        self.output_queue.put_nowait(json_data)
                    except asyncio.QueueFull:
                        # Queue is full - log warning but don't break the stream
                        # This can happen during high-throughput audio responses
                        logger.warning("Output queue full, dropping response to prevent backpressure")
                        # Continue processing instead of breaking the stream

            except json.JSONDecodeError as ex:
                logger.error(f"JSON decode error in _process_responses: {ex}")
                await self.output_queue.put({"raw_data": response_data})
                # Don't break on JSON errors, continue processing
                continue
            except StopAsyncIteration:
                # Stream has ended normally
                logger.info("Bedrock stream has ended (StopAsyncIteration)")
                break
            except Exception as e:
                # Handle ValidationException and other errors
                error_str = str(e)
                if "ValidationException" in error_str:
                    logger.error(f"Bedrock validation error: {error_str}")
                    # Send error to client but don't break the stream
                    await self.output_queue.put({"event": {"error": {"message": f"Validation error: {error_str}"}}})
                    continue
                else:
                    logger.error("Bedrock receive failed (%s)", type(e).__name__)
                    # Only break on serious errors
                    break

        logger.info("Bedrock response processing loop ended, closing stream")
        self.is_active = False
        await self.close()

    async def _handle_tool_processing(self, prompt_name, tool_name, tool_use_content, tool_use_id):
        """Handle tool processing in background without blocking event processing"""
        try:
            logger.info(f"[Tool Processing] Starting: {tool_name} with ID: {tool_use_id}")
            toolResult = await self.processToolUse(tool_name, tool_use_content)
            logger.info(f"[Tool Processing] Completed: {tool_name}")

            # Send tool start event
            toolContent = str(uuid.uuid4())
            tool_start_event = S2sEvent.content_start_tool(prompt_name, toolContent, tool_use_id)
            await self.send_raw_event(tool_start_event)

            # Also send tool start event to WebSocket client
            tool_start_event_copy = tool_start_event.copy()
            tool_start_event_copy["timestamp"] = int(time.time() * 1000)
            await self.output_queue.put(tool_start_event_copy)

            # Send tool result event
            if isinstance(toolResult, dict):
                content_json_string = json.dumps(toolResult)
            else:
                content_json_string = toolResult

            tool_result_event = S2sEvent.text_input_tool(prompt_name, toolContent, content_json_string)
            logger.debug(f"Tool result: {tool_result_event}")
            await self.send_raw_event(tool_result_event)

            # Also send tool result event to WebSocket client
            tool_result_event_copy = tool_result_event.copy()
            tool_result_event_copy["timestamp"] = int(time.time() * 1000)
            await self.output_queue.put(tool_result_event_copy)

            # Send tool content end event
            tool_content_end_event = S2sEvent.content_end(prompt_name, toolContent)
            await self.send_raw_event(tool_content_end_event)

            # Also send tool content end event to WebSocket client
            tool_content_end_event_copy = tool_content_end_event.copy()
            tool_content_end_event_copy["timestamp"] = int(time.time() * 1000)
            await self.output_queue.put(tool_content_end_event_copy)

        except Exception as e:
            logger.error("Tool processing failed (%s)", type(e).__name__)

    async def processToolUse(self, toolName, toolUseContent):
        """Return the tool result"""
        logger.debug(f"Tool Use Content: {toolUseContent}")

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
                from datetime import datetime

                return {"result": datetime.now(UTC).strftime("%A, %Y-%m-%d %H:%M:%S") + " in UTC"}

            if toolName == "identify_employee":
                return self._tool_identify_employee(args.get("name_or_email", ""))

            if toolName == "list_my_forms":
                return self._tool_list_my_forms()

            if toolName == "start_form":
                return self._tool_start_form(args.get("form_title", ""))

            if toolName == "save_form_answer":
                return self._tool_save_form_answer(args.get("field_name", ""), args.get("value"))

            if toolName == "submit_form":
                return self._tool_submit_form()

            return {"result": "no result found"}
        except Exception as ex:
            logger.error(
                "Tool invocation failed (%s)",
                type(ex).__name__,
            )
            return {
                "result": "An error occurred while attempting to retrieve information related to the toolUse event."
            }

    def _tool_identify_employee(self, name_or_email):
        if not name_or_email:
            return {"error": "Please provide the employee's name or email."}
        match = forms_store.find_employee(name_or_email)
        if not match:
            return {"error": f"I couldn't find anyone named '{name_or_email}'. Could you double check the spelling?"}
        if "ambiguous" in match:
            names = [m["full_name"] for m in match["ambiguous"]]
            return {"error": f"That name matches multiple people: {', '.join(names)}. Could you give a full name?"}

        self.current_employee = match
        self.current_assignment_id = None
        pending = [
            f for f in forms_store.list_my_forms(match["id"]) if f["status"] in ("PENDING", "IN_PROGRESS")
        ]
        return {
            "identified": True,
            "employee": {"full_name": match["full_name"], "job_title": match["job_title"], "team": match["team"]},
            "pending_forms": pending,
        }

    def _tool_list_my_forms(self):
        if not self.current_employee:
            return {"error": "No employee identified yet. Ask who you're speaking with first."}
        return {"forms": forms_store.list_my_forms(self.current_employee["id"])}

    def _tool_start_form(self, form_title):
        if not self.current_employee:
            return {"error": "No employee identified yet. Ask who you're speaking with first."}
        if not form_title:
            return {"error": "Please specify which form to start."}
        result = forms_store.start_form(self.current_employee["id"], form_title)
        if "assignment_id" in result:
            self.current_assignment_id = result["assignment_id"]
        return result

    def _tool_save_form_answer(self, field_name, value):
        if not self.current_employee:
            return {"error": "No employee identified yet. Ask who you're speaking with first."}
        if not self.current_assignment_id:
            return {"error": "No form is currently in progress. Start a form first."}
        if not field_name:
            return {"error": "Missing field_name to save."}
        return forms_store.save_form_answer(
            self.current_assignment_id, self.current_employee["id"], field_name, value)

    def _tool_submit_form(self):
        if not self.current_employee:
            return {"error": "No employee identified yet. Ask who you're speaking with first."}
        if not self.current_assignment_id:
            return {"error": "No form is currently in progress. Start a form first."}
        result = forms_store.submit_form(self.current_assignment_id, self.current_employee["id"])
        if result.get("proposed"):
            self.current_assignment_id = None
        return result

    async def close(self):
        """Close the stream properly."""
        if not self.stream and not self.bedrock_client:
            logger.debug("Stream already closed, skipping cleanup")
            return

        logger.info("Closing Bedrock stream and cleaning up resources")
        self.is_active = False

        # Cancel any ongoing tool processing tasks
        for task in list(self.tool_processing_tasks):
            if not task.done():
                task.cancel()

        # Wait for all tool tasks to complete or be cancelled
        if self.tool_processing_tasks:
            await asyncio.gather(*self.tool_processing_tasks, return_exceptions=True)
        self.tool_processing_tasks.clear()

        # Clear audio queue to prevent processing old audio data
        while not self.audio_input_queue.empty():
            try:
                self.audio_input_queue.get_nowait()
            except asyncio.QueueEmpty:
                break

        # Clear output queue
        while not self.output_queue.empty():
            try:
                self.output_queue.get_nowait()
            except asyncio.QueueEmpty:
                break

        # Reset tool use state
        self.toolUseContent = ""
        self.toolUseId = ""
        self.toolName = ""

        # Reset session information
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

        # Set stream to None to ensure it's properly cleaned up
        self.stream = None
        self.response_task = None
        if self.bedrock_client:
            await self.bedrock_client.close()
            self.bedrock_client = None

        logger.info("Bedrock stream closed successfully")
