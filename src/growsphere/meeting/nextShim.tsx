"use client";

/**
 * The meeting-platform pages were written for their own Next app (`next/link`,
 * `next/navigation`). Inside GrowSphere, which does its own routing, those two
 * imports point here instead, so the page code itself stays as it was.
 */
import { useState, type AnchorHTMLAttributes, type ReactNode } from "react";
import { navigate } from "../App";

/** meeting-platform URL -> GrowSphere URL. */
export function toGrowSphere(href: string): string {
  const [path, query = ""] = href.split("?");
  const room = path.match(/^\/meeting\/([^/]+)(\/summary)?\/?$/);
  if (room) return `/games/room/${room[1]}${room[2] ? "/summary" : ""}${query ? `?${query}` : ""}`;
  if (path === "/" || path === "" || path === "/play" || path === "/create") return "/games";
  return href;
}

export default function Link({
  href,
  children,
  onClick,
  ...rest
}: { href: string; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const target = toGrowSphere(href);
  return (
    <a
      {...rest}
      href={target}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        navigate(target);
      }}
    >
      {children}
    </a>
  );
}

export function useRouter() {
  return {
    push: (href: string) => navigate(toGrowSphere(href)),
    replace: (href: string) => navigate(toGrowSphere(href)),
  };
}

/** The query string as it was when the page opened (the router tidies the address bar afterwards). */
export function useSearchParams() {
  const [params] = useState(() => new URLSearchParams(window.location.search));
  return params;
}
