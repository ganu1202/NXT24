"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Browser speech-to-text (Web Speech API: Chrome, Edge and Safari; not Firefox). */
type SpeechResultEvent = {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
};

type SpeechRecognizer = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = {
  SpeechRecognition?: new () => SpeechRecognizer;
  webkitSpeechRecognition?: new () => SpeechRecognizer;
};

function recognizerClass() {
  if (typeof window === "undefined") return undefined;
  const speech = window as unknown as SpeechWindow;
  return speech.SpeechRecognition ?? speech.webkitSpeechRecognition;
}

export function speechSupported() {
  return Boolean(recognizerClass());
}

/**
 * Turns this person's speech into text. Each finished phrase goes to `onPhrase`; the phrase
 * still being spoken is `interim`. Browsers stop listening after a pause, so it restarts
 * itself until `stop()` is called.
 */
export function useSpeechCaptions(onPhrase: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const recognizerRef = useRef<SpeechRecognizer | null>(null);
  const wantedRef = useRef(false);
  const onPhraseRef = useRef(onPhrase);

  useEffect(() => {
    onPhraseRef.current = onPhrase;
  }, [onPhrase]);

  const stop = useCallback(() => {
    wantedRef.current = false;
    recognizerRef.current?.stop();
    recognizerRef.current = null;
    setListening(false);
    setInterim("");
  }, []);

  const start = useCallback(() => {
    const Recognizer = recognizerClass();
    if (!Recognizer) {
      setError(
        "Speech-to-text isn't available in this browser. You can type instead.",
      );
      return;
    }
    setError("");
    wantedRef.current = true;

    const run = () => {
      const recognizer = new Recognizer();
      recognizer.continuous = true;
      recognizer.interimResults = true;
      recognizer.lang = navigator.language || "en-US";
      recognizer.onresult = (event) => {
        let pending = "";
        for (
          let index = event.resultIndex;
          index < event.results.length;
          index += 1
        ) {
          const result = event.results[index];
          const text = result[0]?.transcript.trim() ?? "";
          if (!text) continue;
          if (result.isFinal) onPhraseRef.current(text);
          else pending += `${text} `;
        }
        setInterim(pending.trim());
      };
      recognizer.onerror = (event) => {
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          setError(
            "Microphone access was blocked, so captions are off. You can type instead.",
          );
          wantedRef.current = false;
        } else if (event.error === "audio-capture") {
          setError("No microphone was found. You can type instead.");
          wantedRef.current = false;
        }
        // "no-speech" and "aborted" are normal pauses: onend restarts.
      };
      recognizer.onend = () => {
        setInterim("");
        if (wantedRef.current) {
          try {
            run();
            return;
          } catch {
            wantedRef.current = false;
          }
        }
        recognizerRef.current = null;
        setListening(false);
      };
      recognizerRef.current = recognizer;
      recognizer.start();
    };

    try {
      run();
      setListening(true);
    } catch {
      wantedRef.current = false;
      setError("Captions could not start. You can type instead.");
    }
  }, []);

  useEffect(() => stop, [stop]);

  return {
    supported: speechSupported(),
    listening,
    interim,
    error,
    start,
    stop,
  };
}
