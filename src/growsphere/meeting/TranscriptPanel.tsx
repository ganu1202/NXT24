"use client";

import { useEffect, useRef, useState } from "react";
import { api, API_WS_URL, logClientEvent } from "./api";

type Entry = { speaker_name: string; text: string; created_at: string };

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function TranscriptPanel({ code, displayName }: { code: string; displayName: string }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const wsRef = useRef<WebSocket | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getTranscript(code).then(setEntries).catch(() => {});

    const ws = new WebSocket(`${API_WS_URL}/ws/transcript/${code}?name=${encodeURIComponent(displayName)}`);
    wsRef.current = ws;
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === "segment") {
        setEntries((prev) => [...prev, msg]);
      }
    };
    ws.onerror = () => logClientEvent(code, "transcript", "ws_error");
    ws.onclose = (e) => logClientEvent(code, "transcript", "ws_close", { code: e.code });

    return () => ws.close();
  }, [code, displayName]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [entries]);

  function startListening() {
    const SpeechRecognitionCtor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setSupported(false);
      logClientEvent(code, "transcript", "speech_unsupported");
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      const results = (event as { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }).results;
      for (let i = 0; i < results.length; i++) {
        const result = results[i];
        if (result.isFinal) {
          const text = result[0].transcript.trim();
          if (text) {
            wsRef.current?.send(JSON.stringify({ type: "segment", text }));
          }
        }
      }
    };
    recognition.onerror = (event) => {
      const err = (event as { error?: string; message?: string }).error;
      const message = (event as { error?: string; message?: string }).message;
      logClientEvent(code, "transcript", "speech_error", { error: err, message });
      if (err === "not-allowed" || err === "service-not-allowed") {
        // mic permission denied — stop retrying, let the user retry manually
        recognitionRef.current = null;
        setListening(false);
      }
    };
    recognition.onend = () => {
      // auto-restart unless the user explicitly stopped it (speech APIs end after silence)
      if (recognitionRef.current === recognition) recognition.start();
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
    logClientEvent(code, "transcript", "mic_started");
  }

  function toggleListening() {
    if (listening) {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognition?.stop();
      setListening(false);
      return;
    }
    startListening();
  }

  useEffect(() => {
    startListening();
    return () => {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between border-b border-black/10 pb-3 dark:border-white/10">
        <h2 className="font-semibold">Live Transcript</h2>
        <div className="flex items-center gap-3">
          <a
            href={api.transcriptDownloadUrl(code)}
            className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Download .txt
          </a>
          <button
            onClick={toggleListening}
            className={listening ? "btn-secondary text-xs" : "btn-primary text-xs"}
          >
            {listening ? "Stop captioning" : "Start captioning my mic"}
          </button>
        </div>
      </div>

      {!supported && (
        <p className="text-sm text-amber-600 dark:text-amber-400">
          Your browser doesn&apos;t support live speech capture (try Chrome or Edge). You can still read and
          download whatever others have captured.
        </p>
      )}

      <div ref={listRef} className="h-56 space-y-1.5 overflow-y-auto rounded-md border border-black/10 p-2 text-sm dark:border-white/10">
        {entries.length === 0 && <p className="text-neutral-400">No transcript captured yet.</p>}
        {entries.map((e, i) => (
          <p key={i}>
            <span className="font-medium">{e.speaker_name}:</span> {e.text}
          </p>
        ))}
      </div>
    </div>
  );
}
