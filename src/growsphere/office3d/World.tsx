"use client";

import { useSyncExternalStore } from "react";
import { navigate } from "../App";

const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// ---------- Home's leave: the cards slide away, then the page opens ----------

let travelling = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** True while Home is playing its leave animation. */
export function useTraveling() {
  return useSyncExternalStore(
    subscribe,
    () => travelling,
    () => false,
  );
}

const CARDS_OUT_MS = 450;
const ARRIVAL_MS = 1200;

/** Opens `path` from a Home card: the cards slide away, then the page fades in. */
export function travelTo(path: string) {
  if (travelling) return;
  if (reducedMotion()) {
    navigate(path);
    return;
  }
  travelling = true;
  emit();
  setTimeout(() => {
    document.documentElement.dataset.officeArrival = "";
    window.setTimeout(
      () => delete document.documentElement.dataset.officeArrival,
      ARRIVAL_MS,
    );
    navigate(path);
    travelling = false;
    emit();
  }, CARDS_OUT_MS);
}
