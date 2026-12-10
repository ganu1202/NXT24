"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { API_URL, API_WS_URL, logClientEvent } from "./api";

/**
 * Live meeting transcript, served by the meeting-platform API:
 *   WS  /ws/transcript/{code}?name={speaker}        send {"type":"segment","text"}; every segment
 *                                                   (the sender's too) is broadcast to the room
 *   GET /api/meetings/{code}/transcript             the transcript so far
 *   GET /api/meetings/{code}/transcript.txt         the same, as a .txt download
 */
export type TranscriptSegment = {
  speaker_name: string;
  text: string;
  created_at: string;
};

export type TranscriptStatus = "connecting" | "live" | "reconnecting";

export function transcriptSocketUrl(code: string, name: string) {
  return `${API_WS_URL}/ws/transcript/${encodeURIComponent(code)}?name=${encodeURIComponent(name)}`;
}

export function transcriptDownloadUrl(code: string) {
  return `${API_URL}/api/meetings/${encodeURIComponent(code)}/transcript.txt`;
}

export async function fetchTranscript(
  code: string,
): Promise<TranscriptSegment[]> {
  const response = await fetch(
    `${API_URL}/api/meetings/${encodeURIComponent(code)}/transcript`,
    {
      cache: "no-store",
    },
  );
  if (!response.ok)
    throw new Error(`Could not load the transcript (${response.status}).`);
  return response.json();
}

/** "Speaker: text" lines, for the AI summary. */
export function transcriptToText(segments: TranscriptSegment[]) {
  return segments
    .map((segment) => `${segment.speaker_name}: ${segment.text}`)
    .join("\n");
}

const keyOf = (segment: TranscriptSegment) =>
  `${segment.created_at}\u0000${segment.speaker_name}\u0000${segment.text}`;

/**
 * Adds segments in time order, skipping ones already shown: the history and the live
 * broadcast overlap while connecting, and after a reconnect the history is loaded again.
 */
export function mergeSegments(
  current: TranscriptSegment[],
  incoming: TranscriptSegment[],
) {
  const seen = new Set(current.map(keyOf));
  const added = incoming.filter((segment) => {
    const key = keyOf(segment);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (added.length === 0) return current;
  return [...current, ...added].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
}

const RETRY_MS = [1000, 2000, 4000, 8000, 15000];

/** The room's transcript: the history, then every segment as it is broadcast. */
export function useLiveTranscript(code: string, speakerName: string) {
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [status, setStatus] = useState<TranscriptStatus>("connecting");
  const [historyError, setHistoryError] = useState("");
  const socketRef = useRef<WebSocket | null>(null);
  // Spoken phrases said while disconnected, sent as soon as the connection is back.
  const queueRef = useRef<string[]>([]);

  useEffect(() => {
    let closed = false;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    // Load (or reload, after a reconnect) what was said before this connection.
    const loadHistory = () =>
      fetchTranscript(code)
        .then((history) => {
          if (closed) return;
          setHistoryError("");
          setSegments((current) => mergeSegments(current, history));
        })
        .catch((problem: unknown) => {
          if (closed) return;
          setHistoryError(
            problem instanceof Error
              ? problem.message
              : "Could not load the transcript.",
          );
        });

    const connect = () => {
      const socket = new WebSocket(transcriptSocketUrl(code, speakerName));
      socketRef.current = socket;
      socket.onopen = () => {
        if (attempt > 0) void loadHistory();
        attempt = 0;
        setStatus("live");
        for (const text of queueRef.current.splice(0)) {
          socket.send(JSON.stringify({ type: "segment", text }));
        }
        logClientEvent(code, "transcript", "ws_open");
      };
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(String(event.data));
          if (message?.type !== "segment" || typeof message.text !== "string")
            return;
          const segment: TranscriptSegment = {
            speaker_name: String(message.speaker_name ?? ""),
            text: message.text,
            created_at: String(message.created_at ?? new Date().toISOString()),
          };
          setSegments((current) => mergeSegments(current, [segment]));
        } catch {
          // Not JSON: ignore it.
        }
      };
      socket.onclose = (event) => {
        if (socketRef.current === socket) socketRef.current = null;
        if (closed) return;
        logClientEvent(code, "transcript", "ws_close", {
          code: event.code,
          reason: event.reason,
        });
        setStatus("reconnecting");
        retryTimer = setTimeout(
          connect,
          RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)],
        );
        attempt += 1;
      };
    };

    void loadHistory();
    connect();
    return () => {
      closed = true;
      clearTimeout(retryTimer);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [code, speakerName]);

  /**
   * Sends one segment. False when it was not sent (empty, or not connected); with
   * `queueIfOffline` it is kept and sent on reconnect instead.
   */
  const send = useCallback((text: string, queueIfOffline = false) => {
    const value = text.trim();
    const socket = socketRef.current;
    if (!value) return false;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      if (queueIfOffline) queueRef.current.push(value);
      return false;
    }
    // The server broadcasts it back to everyone, this sender included, so it is not added here.
    socket.send(JSON.stringify({ type: "segment", text: value }));
    return true;
  }, []);

  return { segments, status, historyError, send };
}
