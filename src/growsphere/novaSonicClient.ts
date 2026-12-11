/**
 * Browser-side client for NovaVoiceAgent's Nova Sonic WebSocket relay
 * (GrowSphereBuddy/app/NovaVoiceAgent) -- mic capture, the Nova Sonic S2S
 * event protocol, and PCM playback. Ported from the reference client at
 * cleanup/avatar-demo/client/sonic-client.html, trimmed to what Nova.tsx's
 * voice mode needs (no avatar, no manual voice switcher, no debug log).
 *
 * Only used when NEXT_PUBLIC_NOVA_SONIC_WS_URL is set; Nova.tsx falls back
 * to the browser's own Web Speech API otherwise.
 */

type OnState = (state: "connecting" | "listening" | "speaking" | "understanding" | "unavailable" | "idle") => void;

export type NovaSonicCallbacks = {
  onState: OnState;
  /** Final transcript of what the employee said (role=USER, FINAL stage). */
  onUserTranscript?: (text: string) => void;
  /** Nova's own spoken reply text, as it's generated. */
  onAssistantText?: (text: string) => void;
  onClose?: () => void;
};

function generateId(length = 10): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length }, () => chars.charAt(Math.floor(Math.random() * chars.length))).join("");
}

// Bedrock rejects the prompt with "First content must have SYSTEM role" if
// the first content block isn't SYSTEM -- so this can't be conditional on
// systemPromptOverride being set. Mirrors NovaVoiceAgent/s2s_events.py's own
// DEFAULT_SYSTEM_PROMPT; keep the two in sync if either changes.
export const DEFAULT_SYSTEM_PROMPT =
  "You are Nova, a consultative colleague inside DGS -- think of the tone of an " +
  "experienced, approachable HR business partner: warm, measured, and genuinely " +
  "curious about the person you're talking to, never salesy or chirpy. " +
  "You have exactly one source of truth and one way to act: the ask_grow_sphere_buddy " +
  "tool. Call it for every question that needs a real fact -- Guilds, courses, people, " +
  "events, forms, recognition, workplace information, anything specific to this person " +
  "or the organisation. It can also DO things on this person's behalf, not just answer " +
  "questions -- sending a WhatsApp or email reminder/nudge about upcoming activities, " +
  "registering for an event, proposing recognition, and more. Never say you can't send " +
  "a message, set up a reminder, or take an action before calling the tool to find out " +
  "-- always try the tool first, in the employee's own words. Speak its returned text " +
  "back in your own natural, conversational words; don't read it out verbatim like a " +
  "script, and don't add facts it didn't give you. If it declines something or names a " +
  "human route, keep that substance exactly -- just say it warmly and in your own " +
  "phrasing. Keep turns short: one or two sentences, then pause so they can respond. " +
  "Only small talk (greetings, thanks, 'how are you') doesn't need the tool. If asked " +
  "how you know who they are, or how the routing/system works, answer plainly: you're " +
  "told their real name, role and team from the company directory when they log in, " +
  "and every question is classified by meaning (not a fixed script) to the GrowSphere " +
  "specialist that handles it -- Guilds, activities/reminders, forms, recognition, " +
  "introductions, or general company questions.";

// Must mirror NovaVoiceAgent/s2s_events.py's DEFAULT_TOOL_CONFIG exactly --
// this is the only thing that actually registers the tool with Bedrock.
// Without it, the model has nothing to call despite the system prompt
// telling it to, so it just narrates a fake "[tool_name(args)]"-looking
// string as plain text instead of emitting a real toolUse event.
const TOOL_CONFIG = {
  tools: [
    {
      toolSpec: {
        name: "getDateTool",
        description: "get information about the current day",
        inputSchema: {
          json: JSON.stringify({ type: "object", properties: {}, required: [] }),
        },
      },
    },
    {
      toolSpec: {
        name: "ask_grow_sphere_buddy",
        description:
          "Ask the GrowSphereBuddy agent anything specific to this employee or the " +
          "organisation -- Guilds, learning, people, events, forms, recognition, " +
          "workplace policy. This is your only source of real facts; call it for " +
          "every substantive question before answering.",
        inputSchema: {
          json: JSON.stringify({
            type: "object",
            properties: { message: { type: "string", description: "The employee's question, in their own words" } },
            required: ["message"],
          }),
        },
      },
    },
  ],
};

export class NovaSonicSession {
  private ws: WebSocket | null = null;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private micStream: MediaStream | null = null;
  private playbackContext: AudioContext | null = null;
  private nextPlayTime = 0;
  private activeSources: AudioBufferSourceNode[] = [];
  private promptName = "";
  private audioContentName = "";
  private textContentName = "";
  private currentGenerationStage: string | null = null;
  private closed = false;

  constructor(
    private readonly wsUrl: string,
    private readonly employeeId: string,
    private readonly systemPromptOverride: string | undefined,
    private readonly callbacks: NovaSonicCallbacks,
  ) {}

  async connect(): Promise<void> {
    this.callbacks.onState("connecting");
    this.ws = new WebSocket(this.wsUrl);

    this.ws.onopen = async () => {
      this.send({ event: { clientConfig: { employeeId: this.employeeId } } });

      this.promptName = `prompt_${generateId()}`;
      this.audioContentName = `audio_${generateId()}`;
      this.textContentName = `text_${generateId()}`;

      this.send({
        event: { sessionStart: { inferenceConfiguration: { maxTokens: 1024, topP: 0.95, temperature: 0.7 } } },
      });
      await new Promise((resolve) => setTimeout(resolve, 100));

      this.send({
        event: {
          promptStart: {
            promptName: this.promptName,
            textOutputConfiguration: { mediaType: "text/plain" },
            audioOutputConfiguration: {
              mediaType: "audio/lpcm",
              sampleRateHertz: 24000,
              sampleSizeBits: 16,
              channelCount: 1,
              voiceId: "tiffany",
              encoding: "base64",
              audioType: "SPEECH",
            },
            toolUseOutputConfiguration: { mediaType: "application/json" },
            toolConfiguration: TOOL_CONFIG,
          },
        },
      });

      this.send({
        event: {
          contentStart: {
            promptName: this.promptName,
            contentName: this.textContentName,
            type: "TEXT",
            interactive: false,
            role: "SYSTEM",
            textInputConfiguration: { mediaType: "text/plain" },
          },
        },
      });
      this.send({
        event: {
          textInput: {
            promptName: this.promptName,
            contentName: this.textContentName,
            content: this.systemPromptOverride ?? DEFAULT_SYSTEM_PROMPT,
          },
        },
      });
      this.send({ event: { contentEnd: { promptName: this.promptName, contentName: this.textContentName } } });

      this.send({
        event: {
          contentStart: {
            promptName: this.promptName,
            contentName: this.audioContentName,
            type: "AUDIO",
            interactive: true,
            role: "USER",
            audioInputConfiguration: {
              mediaType: "audio/lpcm",
              sampleRateHertz: 16000,
              sampleSizeBits: 16,
              channelCount: 1,
              audioType: "SPEECH",
              encoding: "base64",
            },
          },
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 200));
      await this.startMic();
    };

    this.ws.onmessage = (event) => this.handleMessage(event);
    this.ws.onerror = () => this.callbacks.onState("unavailable");
    this.ws.onclose = () => {
      this.stopMic();
      this.stopAllPlayback();
      this.callbacks.onClose?.();
    };
  }

  private send(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(payload));
  }

  private async startMic() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      this.micStream = stream;
      this.audioContext = new AudioContext();
      const source = this.audioContext.createMediaStreamSource(stream);
      // ScriptProcessorNode is deprecated in favor of AudioWorklet, but needs
      // no separate worklet file to load/serve -- matches the proven
      // reference client exactly, kept simple for this prototype.
      this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

      this.processor.onaudioprocess = (e) => {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
        const inputData = e.inputBuffer.getChannelData(0);
        const downsampleRatio = this.audioContext!.sampleRate / 16000;
        const outputLength = Math.floor(inputData.length / downsampleRatio);
        const int16Data = new Int16Array(outputLength);
        for (let i = 0; i < outputLength; i++) {
          const sourceIndex = Math.floor(i * downsampleRatio);
          int16Data[i] = Math.max(-32768, Math.min(32767, inputData[sourceIndex] * 32768));
        }
        const bytes = new Uint8Array(int16Data.buffer);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const base64Audio = btoa(binary);
        this.send({
          event: {
            audioInput: { promptName: this.promptName, contentName: this.audioContentName, content: base64Audio },
          },
        });
      };

      source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);
      this.callbacks.onState("listening");
    } catch {
      this.callbacks.onState("unavailable");
    }
  }

  private stopMic() {
    this.processor?.disconnect();
    this.processor = null;
    this.audioContext?.close().catch(() => {});
    this.audioContext = null;
    this.micStream?.getTracks().forEach((track) => track.stop());
    this.micStream = null;
  }

  private async playAudioOutput(base64Audio: string, sampleRate: number) {
    if (!this.playbackContext) {
      this.playbackContext = new AudioContext({ sampleRate });
      this.nextPlayTime = this.playbackContext.currentTime;
    }
    if (this.playbackContext.state === "suspended") await this.playbackContext.resume();

    const binaryString = atob(base64Audio);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
    const int16Data = new Int16Array(bytes.buffer);
    const float32Data = new Float32Array(int16Data.length);
    for (let i = 0; i < int16Data.length; i++) float32Data[i] = int16Data[i] / 32768.0;

    const buffer = this.playbackContext.createBuffer(1, float32Data.length, sampleRate);
    buffer.getChannelData(0).set(float32Data);

    const currentTime = this.playbackContext.currentTime;
    if (this.nextPlayTime < currentTime) this.nextPlayTime = currentTime;

    const source = this.playbackContext.createBufferSource();
    source.buffer = buffer;
    source.connect(this.playbackContext.destination);
    this.activeSources.push(source);
    source.onended = () => {
      this.activeSources = this.activeSources.filter((s) => s !== source);
    };
    source.start(this.nextPlayTime);
    this.nextPlayTime += buffer.duration;
  }

  private stopAllPlayback() {
    for (const source of this.activeSources) {
      try {
        source.stop(0);
        source.disconnect();
      } catch {
        // already stopped
      }
    }
    this.activeSources = [];
    this.playbackContext?.close().catch(() => {});
    this.playbackContext = null;
    this.nextPlayTime = 0;
  }

  private handleMessage(event: MessageEvent) {
    let data: { event?: Record<string, Record<string, unknown>> };
    try {
      data = JSON.parse(event.data);
    } catch {
      return;
    }
    if (!data.event) return;
    const eventType = Object.keys(data.event)[0];
    const eventData = data.event[eventType];

    switch (eventType) {
      case "contentEnd": {
        const stopReason = String(eventData.stopReason || "NONE").toUpperCase();
        if (stopReason === "INTERRUPTED" || stopReason === "INTERRUPTION") {
          this.stopAllPlayback();
          this.callbacks.onState("listening");
        }
        this.currentGenerationStage = null;
        break;
      }
      case "contentStart": {
        const fields = eventData.additionalModelFields;
        if (typeof fields === "string") {
          try {
            this.currentGenerationStage = JSON.parse(fields).generationStage ?? null;
          } catch {
            // not JSON, ignore
          }
        }
        if (eventData.role === "ASSISTANT" && eventData.type === "AUDIO") {
          this.callbacks.onState("speaking");
        }
        break;
      }
      case "audioOutput":
        void this.playAudioOutput(eventData.content as string, 24000);
        break;
      case "textOutput": {
        const role = String(eventData.role || "ASSISTANT").toLowerCase();
        const text = eventData.content as string;
        if (role === "user" && this.currentGenerationStage === "FINAL") {
          this.callbacks.onState("understanding");
          this.callbacks.onUserTranscript?.(text);
        } else if (role === "assistant" && this.currentGenerationStage === "SPECULATIVE") {
          this.callbacks.onAssistantText?.(text);
        }
        break;
      }
    }
  }

  end() {
    if (this.closed) return;
    this.closed = true;
    this.stopMic();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({ event: { contentEnd: { promptName: this.promptName, contentName: this.audioContentName } } });
      this.send({ event: { promptEnd: { promptName: this.promptName } } });
      this.send({ event: { sessionEnd: {} } });
    }
    this.ws?.close();
    this.stopAllPlayback();
  }
}
