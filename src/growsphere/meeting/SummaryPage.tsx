"use client";

import { use, useState } from "react";
import Link from "./nextShim";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { withBasePath } from "./basePath";
import { fetchTranscript, transcriptToText } from "./transcript";

const SECTIONS: { key: "summary" | "action_items" | "minutes_of_meeting" | "next_steps"; title: string; accent: string }[] = [
  { key: "summary", title: "Summary", accent: "border-l-indigo-500" },
  { key: "action_items", title: "Action Items", accent: "border-l-amber-500" },
  { key: "minutes_of_meeting", title: "Minutes of Meeting", accent: "border-l-emerald-500" },
  { key: "next_steps", title: "Next Steps", accent: "border-l-sky-500" },
];

export default function AiSummaryPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const queryClient = useQueryClient();
  const [transcript, setTranscript] = useState("");

  const { data: meeting } = useQuery({ queryKey: ["meeting", code], queryFn: () => api.getMeeting(code) });

  const { data: summary, isLoading } = useQuery({
    queryKey: ["summary", code],
    queryFn: () => api.getSummary(code),
    enabled: !!meeting?.has_summary,
    retry: false,
  });

  // Fill the box with what was captured in the room's live transcript.
  const loadLive = useMutation({
    mutationFn: () => fetchTranscript(code),
    onSuccess: (segments) => setTranscript(transcriptToText(segments)),
  });

  const generate = useMutation({
    mutationFn: () => api.generateSummary(code, transcript),
    onSuccess: (data) => {
      queryClient.setQueryData(["summary", code], data);
      queryClient.invalidateQueries({ queryKey: ["meeting", code] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI Summary</h1>
          {meeting && <p className="mt-1 text-neutral-500">{meeting.title}</p>}
        </div>
        <Link href={withBasePath(`/meeting/${code}`)} className="btn-secondary">
          ← Back to meeting
        </Link>
      </div>

      <section className="card">
        <h2 className="mb-1 font-medium">Meeting transcript / notes</h2>
        <p className="mb-3 text-sm text-neutral-500">
          Paste the meeting transcript, chat log, or notes. Claude (via Amazon Bedrock) will generate a
          summary, action items, minutes of meeting, and next steps.
        </p>
        <textarea
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          rows={8}
          placeholder="Paste transcript or notes here…"
          className="field-input w-full"
        />
        <div className="mt-3 flex items-center gap-3">
          <button
            onClick={() => generate.mutate()}
            disabled={generate.isPending || !transcript.trim()}
            className="btn-primary"
          >
            {generate.isPending ? "Generating…" : "Generate AI Summary"}
          </button>
          <button
            onClick={() => loadLive.mutate()}
            disabled={loadLive.isPending}
            className="btn-secondary"
          >
            {loadLive.isPending ? "Loading…" : "Use live transcript"}
          </button>
          {generate.isPending && <span className="text-sm text-neutral-500">Calling Bedrock…</span>}
        </div>
        {loadLive.isSuccess && loadLive.data.length === 0 && (
          <p className="mt-3 text-sm text-neutral-500">The live transcript is empty so far.</p>
        )}
        {loadLive.isError && (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {(loadLive.error as Error).message}
          </p>
        )}
        {generate.isError && (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {(generate.error as Error).message}
          </p>
        )}
      </section>

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card h-32 animate-pulse" />
          ))}
        </div>
      )}

      {!summary && !isLoading && !generate.isPending && (
        <div className="card text-center text-neutral-500">
          No summary yet — paste notes above and generate one.
        </div>
      )}

      {summary && (
        <section className="grid gap-4 sm:grid-cols-2">
          {SECTIONS.map(({ key, title, accent }) => (
            <div key={key} className={`card border-l-4 ${accent}`}>
              <h3 className="mb-2 font-medium">{title}</h3>
              <p className="whitespace-pre-wrap text-sm text-neutral-700 dark:text-neutral-300">
                {summary[key]}
              </p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
