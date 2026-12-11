"use client";

import { use, useState } from "react";
import Link from "./nextShim";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { withBasePath } from "./basePath";

const SECTIONS: { key: "summary" | "action_items" | "minutes_of_meeting" | "next_steps"; title: string; accent: string }[] = [
  { key: "summary", title: "Summary", accent: "border-l-indigo-500" },
  { key: "action_items", title: "Action Items", accent: "border-l-amber-500" },
  { key: "minutes_of_meeting", title: "Minutes of Meeting", accent: "border-l-emerald-500" },
  { key: "next_steps", title: "Next Steps", accent: "border-l-sky-500" },
];

function formatTranscript(entries: { speaker_name: string; text: string }[]): string {
  return entries.map((e) => `${e.speaker_name}: ${e.text}`).join("\n");
}

export default function AiSummaryPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const queryClient = useQueryClient();
  const [transcript, setTranscript] = useState("");
  const [usedLiveTranscript, setUsedLiveTranscript] = useState(false);

  const { data: meeting } = useQuery({ queryKey: ["meeting", code], queryFn: () => api.getMeeting(code) });

  const { data: liveTranscript } = useQuery({
    queryKey: ["transcript", code],
    queryFn: () => api.getTranscript(code),
    refetchInterval: 5000,
  });

  const loadLiveTranscript = () => {
    if (liveTranscript && liveTranscript.length > 0) {
      setTranscript(formatTranscript(liveTranscript));
      setUsedLiveTranscript(true);
    }
  };

  const { data: summary, isLoading } = useQuery({
    queryKey: ["summary", code],
    queryFn: () => api.getSummary(code),
    enabled: !!meeting?.has_summary,
    retry: false,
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
        <div className="mb-1 flex items-center justify-between">
          <h2 className="font-medium">Meeting transcript / notes</h2>
          {liveTranscript && liveTranscript.length > 0 && (
            <button onClick={loadLiveTranscript} className="btn-secondary text-xs">
              Use live transcript ({liveTranscript.length} lines)
            </button>
          )}
        </div>
        <p className="mb-3 text-sm text-neutral-500">
          {usedLiveTranscript
            ? "Loaded from this meeting's captured live transcript — edit if needed, then generate."
            : "Paste the meeting transcript, chat log, or notes, or load the captured live transcript above. Claude (via Amazon Bedrock) will generate a summary, action items, minutes of meeting, and next steps."}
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
          {generate.isPending && <span className="text-sm text-neutral-500">Calling Bedrock…</span>}
        </div>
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
