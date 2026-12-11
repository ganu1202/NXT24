"use client";

import { use, useEffect, useState } from "react";
import Link from "./nextShim";
import { useRouter, useSearchParams } from "./nextShim";
import dynamic from "next/dynamic";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { withBasePath } from "./basePath";
import { ScribbleLogo } from "./ScribbleLogo";
import { personaById } from "../data";
import { usePrototypeState } from "../usePrototypeState";

const JitsiRoom = dynamic(() => import("./JitsiRoom").then((m) => m.JitsiRoom), {
  ssr: false,
});

const ScribbleGame = dynamic(() => import("./ScribbleGame").then((m) => m.ScribbleGame), {
  ssr: false,
});

const UnoGame = dynamic(() => import("./UnoGame").then((m) => m.UnoGame), {
  ssr: false,
});

const TranscriptPanel = dynamic(() => import("./TranscriptPanel").then((m) => m.TranscriptPanel), {
  ssr: false,
});

const STATUS_STYLES: Record<string, string> = {
  created: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  active: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  ended: "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
};

function timeRemaining(endsAt: string): string {
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return "Ending now";
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return "Less than a minute left";
  if (minutes === 1) return "1 minute left";
  if (minutes < 60) return `${minutes} minutes left`;
  return `${Math.round(minutes / 60)}h left`;
}

export default function MeetingRoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const quickPlayName = searchParams.get("play") === "1" ? searchParams.get("name") ?? "" : "";
  const gameType = searchParams.get("game") === "uno" ? "uno" : "scribble";
  // Who's joining is already known -- there's no case where the person at
  // the keyboard isn't the signed-in persona, so the join step is a single
  // button, not a name prompt.
  const myName = personaById(usePrototypeState().activePersonaId).name;
  const [participantName] = useState(quickPlayName || myName);
  const [joined, setJoined] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showGame, setShowGame] = useState(!!quickPlayName);
  const [showTranscript, setShowTranscript] = useState(true);
  const [hasLeft, setHasLeft] = useState(false);

  const handleLeave = () => {
    setJoined(false);
    setShowGame(false);
    setHasLeft(true);
    router.push(withBasePath("/"));
  };

  const { data: meeting, isLoading, isError, refetch } = useQuery({
    queryKey: ["meeting", code],
    queryFn: () => api.getMeeting(code),
    retry: false,
    refetchInterval: 4000,
  });

  const { data: jitsiConfig, isError: jitsiError } = useQuery({
    queryKey: ["jitsi-config", code],
    queryFn: () => api.getJitsiConfig(code, participantName),
    enabled: joined,
    retry: false,
  });

  const join = useMutation({
    mutationFn: () => api.joinMeeting(code, participantName),
    onSuccess: () => {
      setJoined(true);
      refetch();
    },
  });

  useEffect(() => {
    if (quickPlayName && !joined && !join.isPending) {
      join.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickPlayName]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="card h-20 animate-pulse" />
        <div className="card h-16 animate-pulse" />
      </div>
    );
  }

  if (isError || !meeting) {
    return (
      <div className="card mx-auto max-w-md text-center">
        <p className="text-lg font-medium">Meeting not found</p>
        <p className="mt-1 text-sm text-neutral-500">
          No meeting exists with code <code className="font-mono">{code}</code>.
        </p>
        <Link href={withBasePath("/")} className="btn-secondary mt-4 inline-flex">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{meeting.title}</h1>
            <span className={`badge ${STATUS_STYLES[meeting.status] ?? ""}`}>{meeting.status}</span>
            {meeting.status !== "ended" && (
              <span className="text-sm text-neutral-500">{timeRemaining(meeting.ends_at)}</span>
            )}
          </div>
          <p className="mt-1 text-neutral-500">
            Hosted by {meeting.host_name} · code{" "}
            <code className="rounded bg-black/5 px-1.5 py-0.5 font-mono text-xs dark:bg-white/10">
              {meeting.code}
            </code>
          </p>
        </div>
        <div className="flex gap-2 text-sm">
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="btn-secondary"
          >
            {copied ? "Copied!" : "Copy join link"}
          </button>
          <Link href={withBasePath(`/meeting/${code}/summary`)} className="btn-secondary">
            AI Summary
          </Link>
          {joined && !jitsiError && (
            <button onClick={() => setShowGame((v) => !v)} className="btn-secondary">
              {gameType === "uno" ? <>🎴 UNO</> : <><ScribbleLogo className="h-4 w-4" /> Scribble</>}
            </button>
          )}
          {joined && !jitsiError && (
            <button onClick={() => setShowTranscript((v) => !v)} className="btn-secondary">
              📝 Transcript
            </button>
          )}
        </div>
      </div>

      <section className="card">
        <h2 className="mb-3 font-medium">Participants ({meeting.participants.length})</h2>
        <ul className="flex flex-wrap gap-2 text-sm">
          {meeting.participants.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              {p.name}
            </li>
          ))}
          {meeting.participants.length === 0 && (
            <li className="text-neutral-500">No one has joined yet.</li>
          )}
        </ul>
      </section>

      {meeting.status === "ended" ? (
        <div className="card mx-auto max-w-md text-center text-neutral-500">
          This meeting has ended.
        </div>
      ) : (
        <>
          {!joined && !hasLeft && (
            <section className="card mx-auto max-w-md text-center">
              <h2 className="mb-1 font-medium">Join this meeting</h2>
              <p className="mb-3 text-sm text-neutral-500">Joining as {participantName}</p>
              <button
                onClick={() => join.mutate()}
                disabled={join.isPending}
                className="btn-primary"
              >
                {join.isPending ? "Joining…" : "Join"}
              </button>
              {join.isError && (
                <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
                  {(join.error as Error).message}
                </p>
              )}
            </section>
          )}

          {joined && jitsiError && (
            <div className="card mx-auto max-w-md text-center text-neutral-500">
              This meeting has ended.
            </div>
          )}

          {joined && jitsiConfig && (
            <div className={showGame ? "grid gap-4 lg:grid-cols-[1fr_320px]" : undefined}>
              <div className={showGame ? "order-2 lg:order-1" : undefined}>
                {gameType === "uno" ? (
                  <UnoGame code={code} displayName={participantName} />
                ) : (
                  <ScribbleGame code={code} displayName={participantName} />
                )}
              </div>

              <section
                className={
                  showGame
                    ? "order-1 card flex flex-col gap-2 p-2 lg:order-2 lg:h-[640px]"
                    : "card p-2"
                }
              >
                {showGame && (
                  <p className="px-1 text-xs font-medium text-neutral-500">
                    Participants
                  </p>
                )}
                <div className="relative" style={{ height: showGame ? 600 : 480 }}>
                  <JitsiRoom
                    domain={jitsiConfig.domain}
                    roomName={jitsiConfig.room_name}
                    displayName={participantName}
                    jwt={jitsiConfig.jwt}
                    code={code}
                    onLeave={handleLeave}
                  />
                </div>
              </section>
            </div>
          )}

          {joined && showTranscript && (
            <TranscriptPanel code={code} displayName={participantName} />
          )}
        </>
      )}
    </div>
  );
}
