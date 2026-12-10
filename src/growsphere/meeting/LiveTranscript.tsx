"use client";

import { useEffect, useRef, useState } from "react";
import { useSpeechCaptions } from "./speech";
import { transcriptDownloadUrl, useLiveTranscript } from "./transcript";

const STATUS_LABEL = {
  connecting: "Connecting…",
  live: "Live",
  reconnecting: "Reconnecting…",
};
const STATUS_STYLE = {
  connecting: "bg-amber-100 text-amber-800",
  live: "bg-green-100 text-green-800",
  reconnecting: "bg-amber-100 text-amber-800",
};

const timeOf = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

/**
 * The room's live transcript. Everyone in the room sees every line as it is said or typed;
 * the server keeps it, so it can be downloaded or used for the AI summary.
 */
export function LiveTranscript({
  code,
  displayName,
}: {
  code: string;
  displayName: string;
}) {
  const { segments, status, historyError, send } = useLiveTranscript(
    code,
    displayName,
  );
  // Spoken phrases are queued through a short disconnect; typed lines stay in the box instead.
  const captions = useSpeechCaptions((phrase) => {
    send(phrase, true);
  });
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  const pinnedRef = useRef(true);

  // Follow new lines, unless the reader has scrolled up to read earlier ones.
  useEffect(() => {
    const list = listRef.current;
    if (list && pinnedRef.current) list.scrollTop = list.scrollHeight;
  }, [segments, captions.interim]);

  const live = status === "live";

  return (
    <section
      className="card live-transcript"
      aria-labelledby={`transcript-${code}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 id={`transcript-${code}`} className="font-medium">
            Live transcript
          </h2>
          <span className={`badge ${STATUS_STYLE[status]}`} role="status">
            {STATUS_LABEL[status]}
          </span>
        </div>
        <div className="flex gap-2 text-sm">
          {captions.supported && (
            <button
              type="button"
              className={captions.listening ? "btn-primary" : "btn-secondary"}
              aria-pressed={captions.listening}
              onClick={captions.listening ? captions.stop : captions.start}
              disabled={!live && !captions.listening}
            >
              {captions.listening ? "Stop captions" : "Start captions"}
            </button>
          )}
          <a
            className="btn-secondary"
            href={transcriptDownloadUrl(code)}
            download
          >
            Download .txt
          </a>
        </div>
      </div>

      {!captions.supported && (
        <p className="mb-2 text-sm text-neutral-500">
          Speech-to-text isn&apos;t available in this browser. You can still
          type below.
        </p>
      )}
      {captions.error && (
        <p className="mb-2 text-sm text-red-700">{captions.error}</p>
      )}
      {historyError && (
        <p className="mb-2 text-sm text-red-700">{historyError}</p>
      )}

      <ol
        ref={listRef}
        className="live-transcript-list"
        aria-live="polite"
        onScroll={(event) => {
          const list = event.currentTarget;
          pinnedRef.current =
            list.scrollHeight - list.scrollTop - list.clientHeight < 24;
        }}
      >
        {segments.map((segment) => (
          <li
            key={`${segment.created_at}-${segment.speaker_name}-${segment.text}`}
          >
            <span className="live-transcript-meta">
              <strong>{segment.speaker_name}</strong>
              <time dateTime={segment.created_at}>
                {timeOf(segment.created_at)}
              </time>
            </span>
            <p>{segment.text}</p>
          </li>
        ))}
        {captions.interim && (
          <li className="is-interim">
            <span className="live-transcript-meta">
              <strong>{displayName}</strong>
              <span>speaking…</span>
            </span>
            <p>{captions.interim}</p>
          </li>
        )}
        {segments.length === 0 && !captions.interim && (
          <li className="is-empty">
            Nothing yet. Start captions or type a line, and everyone in the room
            will see it here.
          </li>
        )}
      </ol>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!draft.trim()) return;
          if (send(draft)) {
            setDraft("");
            setSendError("");
          } else {
            setSendError(
              "Not connected right now. Your line is kept; try again in a moment.",
            );
          }
        }}
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Type a line for the transcript"
          aria-label="Add a line to the transcript"
          className="field-input flex-1"
        />
        <button
          type="submit"
          className="btn-primary"
          disabled={!live || !draft.trim()}
        >
          Add
        </button>
      </form>
      {sendError && <p className="mt-2 text-sm text-red-700">{sendError}</p>}
    </section>
  );
}
