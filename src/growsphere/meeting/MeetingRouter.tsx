"use client";

import { useEffect, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import MeetingRoomPage from "./MeetingRoomPage";
import SummaryPage from "./SummaryPage";

/**
 * Serves the meeting-platform pages inside GrowSphere:
 *   /games/room/{code}          the room (video + Sketch & Guess)
 *   /games/room/{code}/summary  the AI summary
 * The backend is the existing meeting-platform API (see ./api.ts).
 */
export function isMeetingPath(pathname: string): boolean {
  return /^\/games\/room\/[^/]+(\/summary)?\/?$/.test(pathname);
}

export function MeetingRouter({ path }: { path: string }) {
  const [client] = useState(() => new QueryClient());
  const pathname = path.split("?")[0];
  const match = pathname.match(/^\/games\/room\/([^/]+)(\/summary)?\/?$/);
  const code = match ? decodeURIComponent(match[1]) : "";
  const isSummary = Boolean(match?.[2]);
  const params = useMemo(() => Promise.resolve({ code }), [code]);

  // The page has read ?play=1&name=... by now. Remove it from the address bar so that
  // "Copy join link" shares the room, not this player's name.
  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      params.delete("play");
      params.delete("name");
      const rest = params.toString();
      window.history.replaceState({}, "", window.location.pathname + (rest ? `?${rest}` : ""));
    }, 1200);
    return () => clearTimeout(timer);
  }, [code]);

  if (!code) return null;
  return (
    <QueryClientProvider client={client}>
      <main className="module-page meeting-app">
        {isSummary ? <SummaryPage key={code} params={params} /> : <MeetingRoomPage key={code} params={params} />}
      </main>
    </QueryClientProvider>
  );
}
