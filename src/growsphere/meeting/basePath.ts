export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function withBasePath(path: string): string {
  return `${BASE_PATH}${path}`;
}

// usePathname() reflects the real browser URL (which still has the proxy prefix),
// but the Next.js server never sees that prefix (nginx strips it before forwarding).
// Strip it back off so route comparisons agree between server and client render.
export function stripBasePath(pathname: string): string {
  if (BASE_PATH && pathname.startsWith(BASE_PATH)) {
    const rest = pathname.slice(BASE_PATH.length);
    return rest === "" ? "/" : rest;
  }
  return pathname;
}
