"use client";

import { useEffect } from "react";

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const REVEAL_TARGETS = [
  ".app-main > main > *",
  ".app-main > main [class*='grid'] > *",
  ".app-main > main .module-list > *",
].join(", ");
const MAX_TARGETS = 120;

/** Sections and cards rise and fade in as they scroll into view. */
export function useScrollReveal(path: string, enabled: boolean) {
  useEffect(() => {
    if (
      !enabled ||
      typeof IntersectionObserver === "undefined" ||
      reducedMotion()
    )
      return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let observer: IntersectionObserver | null = null;

    const start = requestAnimationFrame(() => {
      const elements = [
        ...document.querySelectorAll<HTMLElement>(REVEAL_TARGETS),
      ].slice(0, MAX_TARGETS);
      observer = new IntersectionObserver(
        (entries) => {
          let batch = 0;
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const el = entry.target as HTMLElement;
            observer?.unobserve(el);
            const delay = Math.min(batch++, 6) * 70;
            el.style.transitionDelay = `${delay}ms`;
            el.classList.add("is-revealed");
            // Hand the element back to its own styles (hover transitions etc.) once it has arrived.
            timers.push(
              setTimeout(() => {
                el.classList.remove("reveal", "is-revealed");
                el.style.transitionDelay = "";
              }, 800 + delay),
            );
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
      );
      for (const el of elements) {
        el.classList.add("reveal");
        observer.observe(el);
      }
    });

    return () => {
      cancelAnimationFrame(start);
      observer?.disconnect();
      timers.forEach(clearTimeout);
      document.querySelectorAll<HTMLElement>(".reveal").forEach((el) => {
        el.classList.remove("reveal", "is-revealed");
        el.style.transitionDelay = "";
      });
    };
  }, [path, enabled]);
}
