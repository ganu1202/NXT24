export const API_URL = (
  process.env.NEXT_PUBLIC_MEETING_API_URL ?? "https://d2l4s3i512978c.cloudfront.net/app/8000"
).replace(/\/$/, "");

export const API_WS_URL = API_URL.replace(/^https/, "wss").replace(/^http/, "ws");

export type Meeting = {
  id: string;
  code: string;
  title: string;
  host_name: string;
  status: string;
  created_at: string;
  ends_at: string;
};

export type Participant = {
  id: string;
  name: string;
  joined_at: string;
};

export type MeetingDetail = Meeting & {
  participants: Participant[];
  has_summary: boolean;
};

export type JitsiConfig = {
  domain: string;
  room_name: string;
  jwt: string | null;
};

export type GameSession = {
  meeting_code: string;
  meeting_title: string;
  player_count: number;
  status: string;
  game_type: string;
  updated_at: string;
};

export type TranscriptEntry = {
  speaker_name: string;
  text: string;
  created_at: string;
};

export type Summary = {
  meeting_id: string;
  summary: string;
  action_items: string;
  minutes_of_meeting: string;
  next_steps: string;
  generated_at: string;
};

export function logClientEvent(code: string, source: string, event: string, data?: unknown) {
  try {
    fetch(`${API_URL}/api/client-log`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, source, event, data }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // best-effort diagnostics only
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch (err) {
    logClientEvent("unknown", "api", "network_error", { path, message: String(err) });
    throw err;
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    logClientEvent("unknown", "api", "request_failed", {
      path,
      method: init?.method ?? "GET",
      status: res.status,
      detail: body.detail,
    });
    throw new Error(body.detail ?? `Request failed: ${res.status}`);
  }
  return res.json();
}

const recentJoins = new Map<string, { at: number; promise: Promise<Meeting> }>();

export const api = {
  createMeeting: (data: { title: string; host_name: string }) =>
    request<Meeting>("/api/meetings", { method: "POST", body: JSON.stringify(data) }),

  listMeetings: () => request<Meeting[]>("/api/meetings"),

  getMeeting: (code: string) => request<MeetingDetail>(`/api/meetings/${code}`),

  // React runs effects twice in development, which used to add the same person twice.
  // A repeat join for the same room and name within a few seconds reuses the first request.
  joinMeeting: (code: string, participant_name: string) => {
    const key = `${code}|${participant_name}`;
    const recent = recentJoins.get(key);
    if (recent && Date.now() - recent.at < 5000) return recent.promise;
    const promise = request<Meeting>(`/api/meetings/${code}/join`, {
      method: "POST",
      body: JSON.stringify({ participant_name }),
    });
    recentJoins.set(key, { at: Date.now(), promise });
    promise.catch(() => recentJoins.delete(key));
    return promise;
  },

  getJitsiConfig: (code: string, displayName: string) =>
    request<JitsiConfig>(`/api/meetings/${code}/jitsi-config?display_name=${encodeURIComponent(displayName)}`),

  generateSummary: (code: string, transcript: string) =>
    request<Summary>(`/api/meetings/${code}/summary`, {
      method: "POST",
      body: JSON.stringify({ transcript }),
    }),

  getSummary: (code: string) => request<Summary>(`/api/meetings/${code}/summary`),

  listOngoingGames: (gameType?: string) =>
    request<GameSession[]>(`/api/games/ongoing${gameType ? `?game_type=${gameType}` : ""}`),

  getTranscript: (code: string) => request<TranscriptEntry[]>(`/api/meetings/${code}/transcript`),

  transcriptDownloadUrl: (code: string) => `${API_URL}/api/meetings/${code}/transcript.txt`,
};
