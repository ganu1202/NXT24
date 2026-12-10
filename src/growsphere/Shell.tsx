"use client";

import { Suspense, useSyncExternalStore, type ReactNode } from "react";
import App from "./App";

const noopSubscribe = () => () => {};

/**
 * The GrowSphere screens read localStorage, sessionStorage and window.location
 * while rendering, so the shell renders in the browser only.
 */
export function Shell({ children }: { children: ReactNode }) {
  const isClient = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  if (!isClient) return null;
  return (
    <Suspense fallback={null}>
      <App>{children}</App>
    </Suspense>
  );
}
