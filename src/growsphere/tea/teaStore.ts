"use client";

import { useSyncExternalStore } from "react";

// Teas you've scheduled, kept in this browser only (front-end preview: nothing is sent).

export type TeaMessage = { from: "me" | "them"; text: string; at: string };

export type TeaMeeting = {
  id: string;
  topicId: string;
  personId: string;
  /** ISO start time. */
  start: string;
  minutes: number;
  mode: string;
  /** Invited until the colleague accepts (simulated a moment later). */
  status: "invited" | "accepted";
  messages: TeaMessage[];
  createdAt: string;
};

const KEY = "growsphere-tea-v1";
const EVENT = "growsphere-tea-change";
const EMPTY: TeaMeeting[] = [];

let cache: TeaMeeting[] | null = null;

function read(): TeaMeeting[] {
  if (cache) return cache;
  try {
    const saved = localStorage.getItem(KEY);
    cache = saved ? (JSON.parse(saved) as TeaMeeting[]) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: TeaMeeting[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: keep it for this visit.
  }
  window.dispatchEvent(new CustomEvent(EVENT));
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useTeas() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const teaStore = {
  all: read,
  schedule(tea: Omit<TeaMeeting, "id" | "status" | "createdAt">) {
    const meeting: TeaMeeting = {
      ...tea,
      id: `tea-${Date.now().toString(36)}`,
      status: "invited",
      createdAt: new Date().toISOString(),
    };
    write([...read(), meeting]);
    return meeting;
  },
  accept(id: string, reply: string) {
    write(
      read().map((tea) =>
        tea.id === id && tea.status === "invited"
          ? {
              ...tea,
              status: "accepted",
              messages: [
                ...tea.messages,
                { from: "them", text: reply, at: new Date().toISOString() },
              ],
            }
          : tea,
      ),
    );
  },
  say(id: string, text: string) {
    write(
      read().map((tea) =>
        tea.id === id
          ? {
              ...tea,
              messages: [
                ...tea.messages,
                { from: "me", text, at: new Date().toISOString() },
              ],
            }
          : tea,
      ),
    );
  },
  cancel(id: string) {
    write(read().filter((tea) => tea.id !== id));
  },
  /** Tests only. */
  clear() {
    cache = null;
    try {
      localStorage.removeItem(KEY);
    } catch {
      // ignore
    }
  },
};
