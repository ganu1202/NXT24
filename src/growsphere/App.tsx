"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  achievements,
  activities,
  feed,
  guilds,
  personaById,
  recommendations,
  routeDetails,
  searchItems,
} from "./data";
import { ModuleRouter } from "./Modules";
import { GuildStackDeck } from "./GuildSwipe";
import { directoryGuilds } from "./level2Data";
import { prototypeStore } from "./store";
import { usePrototypeState } from "./usePrototypeState";
import { NovaAvatar, NovaCompanion, openNova } from "./Nova";
import { travelTo, useTraveling } from "./office3d/World";
import { useScrollReveal } from "./office3d/scrollReveal";

type IconName = string;

const iconPaths: Record<string, ReactNode> = {
  home: (
    <>
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v11h14V9" />
      <path d="M9 20v-6h6v6" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9 4.9-2.1Z" />
    </>
  ),
  layers: (
    <>
      <path d="m12 2 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5" />
      <path d="m3 17 9 5 9-5" />
    </>
  ),
  sparkles: (
    <>
      <path d="m12 3-1.2 3.8L7 8l3.8 1.2L12 13l1.2-3.8L17 8l-3.8-1.2L12 3Z" />
      <path d="m5 14-.8 2.2L2 17l2.2.8L5 20l.8-2.2L8 17l-2.2-.8L5 14Z" />
      <path d="m19 13-.7 1.8-1.8.7 1.8.7L19 18l.7-1.8 1.8-.7-1.8-.7L19 13Z" />
    </>
  ),
  coffee: (
    <>
      <path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" />
      <path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17" />
      <path d="M7 4v1M11 3v2M15 4v1" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  download: <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />,
  video: (
    <>
      <rect x="3" y="6" width="13" height="12" rx="2" />
      <path d="m16 10.5 5-3v9l-5-3" />
    </>
  ),
  gamepad: (
    <>
      <path d="M8 7h8a5 5 0 0 1 4.8 3.7l1 4c.7 2.8-2.7 4.7-4.7 2.6L15.5 16h-7l-1.6 1.3c-2 2.1-5.4.2-4.7-2.6l1-4A5 5 0 0 1 8 7Z" />
      <path d="M7 11v4M5 13h4M16 12h.01M19 14h.01" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="8" r="6" />
      <path d="m8.5 13-1 9 4.5-3 4.5 3-1-9" />
      <path d="m12 5 .8 1.6 1.7.3-1.2 1.2.3 1.8-1.6-.8-1.6.8.3-1.8-1.2-1.2 1.7-.3L12 5Z" />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="9" width="18" height="12" rx="2" />
      <path d="M12 9v12M3 13h18M7.5 9C5 9 5 5 7 5c2.5 0 5 4 5 4s2.5-4 5-4c2 0 2 4-.5 4" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.7 2.7 0 1 1 3.4 2.6c-.9.3-.9 1.4-.9 2.4M12 18h.01" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  chevron: <path d="m9 18 6-6-6-6" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  panel: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
    </>
  ),
  arrow: (
    <>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  send: (
    <>
      <path d="m22 2-7 20-4-9-9-4 20-7Z" />
      <path d="M22 2 11 13" />
    </>
  ),
  camera: (
    <>
      <path d="M14.5 5 13 3h-2L9.5 5H5a2 2 0 0 0-2 2v11h18V7a2 2 0 0 0-2-2h-4.5Z" />
      <circle cx="12" cy="12" r="4" />
    </>
  ),
  activity: <path d="M3 12h4l2-7 4 14 2-7h6" />,
  database: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M9 17h6" />
    </>
  ),
  lightbulb: (
    <>
      <path d="M9 18h6M10 22h4" />
      <path d="M8.5 15.5a7 7 0 1 1 7 0c-.5.4-.5 1.5-.5 2.5H9c0-1 0-2.1-.5-2.5Z" />
    </>
  ),
  book: (
    <>
      <path d="M4 4h6a2 2 0 0 1 2 2v14a3 3 0 0 0-3-3H4V4ZM20 4h-6a2 2 0 0 0-2 2v14a3 3 0 0 1 3-3h5V4Z" />
    </>
  ),
  heart: (
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
  ),
  message: (
    <>
      <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8Z" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  play: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m10 8 6 4-6 4V8Z" />
    </>
  ),
  wifi: (
    <>
      <path d="M5 12.5a10 10 0 0 1 14 0M8 15.5a6 6 0 0 1 8 0" />
      <circle cx="12" cy="19" r="1" />
    </>
  ),
  close: (
    <>
      <path d="m6 6 12 12M18 6 6 18" />
    </>
  ),
  menu: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </>
  ),
  cloud: (
    <>
      <path d="M17.5 19H7a5 5 0 1 1 1.4-9.8A6 6 0 0 1 20 11a4 4 0 0 1-2.5 8Z" />
    </>
  ),
  code: (
    <>
      <path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14" />
    </>
  ),
  shield: (
    <>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
    </>
  ),
  micOff: (
    <>
      <path d="m3 3 18 18M9 9v2a3 3 0 0 0 5.1 2.1M15 9V6a3 3 0 0 0-5.8-1" />
      <path d="M5 11a7 7 0 0 0 11.7 5.2M19 11a7 7 0 0 1-.4 2.3M12 18v3M9 21h6" />
    </>
  ),
  history: (
    <>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5M12 7v5l3 2" />
    </>
  ),
  expand: (
    <>
      <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
    </>
  ),
  minimize: <path d="M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5" />,
  minus: <path d="M5 12h14" />,
  keyboard: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h4M7 16h10" />
    </>
  ),
  volume: (
    <>
      <path d="M11 5 6 9H3v6h3l5 4V5ZM15 9a4 4 0 0 1 0 6M17.5 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  volumeOff: (
    <>
      <path d="m3 3 18 18M11 8 6 9H3v6h3l5 4v-5M15 9a4 4 0 0 1 1 4" />
    </>
  ),
};

export function Icon({
  name,
  size = 20,
  className = "",
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconPaths[name] || iconPaths.sparkles}
    </svg>
  );
}

type NavItem = { label: string; icon: string; path: string; ai?: boolean; tag?: string };

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { label: "Home", icon: "home", path: "/home" },
      { label: "Discover", icon: "compass", path: "/discover" },
      { label: "My Guilds", icon: "layers", path: "/guilds" },
    ],
  },
  {
    label: "Connect & Play",
    items: [
      { label: "Join for Tea", icon: "coffee", path: "/tea", tag: "Preview" },
      { label: "Game Rooms", icon: "gamepad", path: "/games", tag: "Live" },
      { label: "Communities", icon: "users", path: "/communities" },
      { label: "Events", icon: "calendar", path: "/events" },
    ],
  },
  {
    label: "Personal",
    items: [
      { label: "My Profile", icon: "user", path: "/profile" },
      { label: "My Achievements", icon: "award", path: "/achievements" },
      { label: "My Rewards", icon: "gift", path: "/rewards", tag: "Soon" },
    ],
  },
  {
    label: "Management",
    items: [{ label: "Engagement Insights", icon: "chart", path: "/insights", tag: "Demo" }],
  },
];

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? "brand--compact" : ""}`} aria-label="GrowSphere by dentsu">
      <div className="brand-mark">
        <span />
        <span />
        <span />
      </div>
      {!compact && (
        <div>
          <strong>GrowSphere</strong>
          <small>by dentsu</small>
        </div>
      )}
    </div>
  );
}

type Navigator = { push: (href: string, options?: { scroll?: boolean }) => void };
let appRouter: Navigator | null = null;

/** Called by the shell so `navigate` can use the Next.js router. */
export function setNavigator(next: Navigator | null) {
  appRouter = next;
}

type NavigationHook = (path: string, go: () => void) => void;
let navigationHook: NavigationHook | null = null;

/** Lets the 3D world play its page-to-page transition before the route changes. */
export function setNavigationHook(hook: NavigationHook | null) {
  navigationHook = hook;
}

/** Sent when a link to the page you're already on is clicked, so the page can go back to its start. */
export const SAME_ROUTE_EVENT = "growsphere:same-route";

// This workshop environment serves the app through a reverse proxy at
// /app/<port>/ or /private-app/<port>/ that strips that prefix before
// forwarding the request server-side, but the browser's address bar still
// carries it. next/navigation's router.push writes the exact href it's
// given straight into the address bar, so every internal navigate() call
// has to re-add this prefix or the next reload/RSC fetch 404s through the
// proxy. usePathname() reflects that same prefixed href, so App() below
// strips it back off before using the path for routing/active-state logic.
export function proxyPrefix(): string {
  if (typeof window === "undefined") return "";
  const match = window.location.pathname.match(/^\/(?:app|private-app)\/\d+/);
  return match ? match[0] : "";
}

export function stripProxyPrefix(pathname: string): string {
  const prefix = proxyPrefix();
  if (!prefix || !pathname.startsWith(prefix)) return pathname;
  const stripped = pathname.slice(prefix.length);
  return stripped === "" ? "/" : stripped;
}

export function navigate(path: string) {
  if (typeof window !== "undefined" && stripProxyPrefix(window.location.pathname) === path) {
    window.dispatchEvent(new CustomEvent(SAME_ROUTE_EVENT, { detail: path }));
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const go = () => {
    const href = proxyPrefix() + path;
    if (appRouter) appRouter.push(href, { scroll: false });
    else window.location.assign(href);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  if (navigationHook) navigationHook(path, go);
  else go();
}

function Sidebar({
  collapsed,
  setCollapsed,
  mobileOpen,
  closeMobile,
  path,
}: {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  mobileOpen: boolean;
  closeMobile: () => void;
  path: string;
}) {
  const sidebarPersona = personaById(usePrototypeState().activePersonaId);
  const go = (to: string) => {
    navigate(to);
    closeMobile();
  };
  return (
    <>
      {mobileOpen && (
        <button className="mobile-backdrop" onClick={closeMobile} aria-label="Close navigation" />
      )}
      <aside
        className={`sidebar ${collapsed ? "is-collapsed" : ""} ${mobileOpen ? "is-mobile-open" : ""}`}
      >
        <div className="sidebar-brand">
          <Brand compact={collapsed} />
          <button
            className="icon-button collapse-button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Icon name={collapsed ? "chevron" : "panel"} size={18} />
          </button>
          <button
            className="icon-button mobile-close"
            onClick={closeMobile}
            aria-label="Close menu"
          >
            <Icon name="close" />
          </button>
        </div>
        <nav className="side-nav" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              {!collapsed && <p className="nav-label">{group.label}</p>}
              {group.items.map((item) => {
                const active =
                  item.path === "/guilds"
                    ? path.startsWith("/guilds")
                    : item.path === "/games"
                      ? path === "/games" || path.startsWith("/games/room/")
                      : path === item.path;
                return (
                  <button
                    key={item.path}
                    className={`nav-item ${active ? "active" : ""} ${item.ai ? "ai-item" : ""}`}
                    onClick={() => go(item.path)}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon name={item.icon} size={19} />
                    {!collapsed && (
                      <>
                        <span>{item.label}</span>
                        {item.tag && <em>{item.tag}</em>}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button className="nav-item" title={collapsed ? "Help & Feedback" : undefined}>
            <Icon name="help" size={19} />
            {!collapsed && <span>Help & Feedback</span>}
          </button>
          <button
            className="nav-item"
            onClick={() => go("/settings")}
            title={collapsed ? "Settings" : undefined}
          >
            <Icon name="settings" size={19} />
            {!collapsed && <span>Settings</span>}
          </button>
          <button
            className="profile-compact"
            onClick={() => go("/profile")}
            aria-label="Open profile"
          >
            <Avatar initials={sidebarPersona.initials} tone="indigo" />
            {!collapsed && (
              <>
                <span>
                  <strong>{sidebarPersona.name}</strong>
                  <small>{sidebarPersona.role}</small>
                </span>
                <Icon name="chevron" size={16} />
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}

export function Avatar({
  initials,
  tone = "indigo",
  size = "md",
}: {
  initials: string;
  tone?: string;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span className={`avatar avatar--${tone} avatar--${size}`} aria-hidden="true">
      {initials}
    </span>
  );
}

function Header({ path, onMenu }: { path: string; onMenu: () => void }) {
  const prototype = usePrototypeState();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const title =
    path === "/home"
      ? "Home"
      : path.startsWith("/guilds/")
        ? "Guild"
        : routeDetails[path]?.title || (path.startsWith("/games/room/") ? "Game Rooms" : "GrowSphere");
  const activePersona = personaById(prototype.activePersonaId);
  const unread = prototype.notifications.filter((item) => !item.read).length;
  const results = useMemo(
    () =>
      query.trim()
        ? searchItems
            .filter((i) => `${i.title} ${i.type}`.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 6)
        : [],
    [query],
  );

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        setSearchOpen(false);
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <header className="global-header" ref={headerRef}>
      <div className="mobile-brand-row">
        <button className="icon-button menu-button" onClick={onMenu} aria-label="Open navigation">
          <Icon name="menu" />
        </button>
        <Brand />
      </div>
      <div className="page-crumb">
        <span>GrowSphere</span>
        <Icon name="chevron" size={14} />
        <strong>{title}</strong>
      </div>
      <div className="header-actions">
        <div className="search-wrap">
          <Icon name="search" size={19} />
          <input
            value={query}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search Guilds, people, events and more..."
            aria-label="Global search"
          />
          {searchOpen && query && (
            <div className="dropdown search-results">
              <p className="dropdown-label">Search results</p>
              {results.length ? (
                results.map((result) => (
                  <button
                    key={result.id}
                    onClick={() => {
                      navigate(result.path);
                      setSearchOpen(false);
                      setQuery("");
                    }}
                  >
                    <span className="result-icon">
                      <Icon
                        name={
                          result.type === "Guild"
                            ? "layers"
                            : result.type === "Event"
                              ? "calendar"
                              : "user"
                        }
                        size={17}
                      />
                    </span>
                    <span>
                      <strong>{result.title}</strong>
                      <small>{result.type}</small>
                    </span>
                    <Icon name="chevron" size={16} />
                  </button>
                ))
              ) : (
                <div className="no-results">No results yet. Try a Guild, person or event.</div>
              )}
            </div>
          )}
        </div>
        <div className="dropdown-anchor">
          <button
            className="icon-button notification-button"
            onClick={() => {
              setNotificationsOpen(!notificationsOpen);
              setProfileOpen(false);
            }}
            aria-label="Notifications"
          >
            <Icon name="bell" size={20} />
            {unread > 0 && <i />}
          </button>
          {notificationsOpen && (
            <div className="dropdown notifications">
              <div className="dropdown-heading">
                <strong>Notifications</strong>
                <button className="mark-all" onClick={() => prototypeStore.markAllNotifications()}>
                  {unread ? `${unread} new · Mark all read` : "All caught up"}
                </button>
              </div>
              {prototype.notifications.slice(0, 6).map((item) => (
                <Notification
                  key={item.id}
                  icon={
                    item.type === "EVENT"
                      ? "calendar"
                      : item.type === "ACHIEVEMENT"
                        ? "award"
                        : item.type === "CONNECTION"
                          ? "users"
                          : "bell"
                  }
                  title={item.title}
                  detail={item.detail}
                  read={item.read}
                  onClick={() => {
                    prototypeStore.markNotification(item.id);
                    navigate(item.relatedPath);
                    setNotificationsOpen(false);
                  }}
                />
              ))}
            </div>
          )}
        </div>
        <div className="dropdown-anchor">
          <button
            className="header-profile"
            onClick={() => {
              setProfileOpen(!profileOpen);
              setNotificationsOpen(false);
            }}
            aria-label="Open profile menu"
          >
            <Avatar initials={activePersona.initials} tone="indigo" />
            <span>
              <strong>{activePersona.name}</strong>
              <small>{activePersona.role}</small>
            </span>
            <Icon name="chevronDown" size={15} />
          </button>
          {profileOpen && (
            <div className="dropdown profile-menu">
              <div className="profile-menu-head">
                <Avatar initials={activePersona.initials} tone="indigo" size="lg" />
                <span>
                  <strong>{activePersona.name}</strong>
                  <small>{activePersona.role} · DGS</small>
                </span>
              </div>
              <button onClick={() => navigate("/profile")}>
                <Icon name="user" size={17} />
                View profile
              </button>
              <button onClick={() => navigate("/settings")}>
                <Icon name="settings" size={17} />
                Settings
              </button>
              <div className="demo-mode">
                <span>Demo experience</span>
                <i>Active</i>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function Notification({
  icon,
  title,
  detail,
  read,
  onClick,
}: {
  icon: string;
  title: string;
  detail: string;
  read: boolean;
  onClick: () => void;
}) {
  return (
    <button className={`notification-row ${read ? "read" : ""}`} onClick={onClick}>
      <span>
        <Icon name={icon} size={17} />
      </span>
      <div>
        <strong>{title}</strong>
        <small>{detail}</small>
      </div>
      {!read && <i />}
    </button>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  action,
  onAction,
}: {
  eyebrow?: string;
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="section-header">
      <div>
        {eyebrow && <span>{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {action && (
        <button onClick={onAction}>
          {action}
          <Icon name="arrow" size={16} />
        </button>
      )}
    </div>
  );
}

function CopilotHero() {
  const [prompt, setPrompt] = useState("");
  const suggestions = [
    "Help me get started",
    "Find a Guild for me",
    "Find someone to learn with",
    "What’s happening this week?",
  ];
  const handoff = (value: string) => {
    if (!value.trim()) return;
    openNova(value.trim());
  };
  return (
    <section className="copilot-hero">
      <NovaAvatar size="medium" />
      <div className="copilot-copy">
        <div className="ai-kicker">
          <Icon name="sparkles" size={15} />
          Your GrowSphere companion
        </div>
        <h2>Make more of your workday with Nova.</h2>
        <p>Discover something new, meet someone interesting or get a little help.</p>
        <div className="prompt-bar">
          <Icon name="sparkles" size={19} />
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handoff(prompt)}
            placeholder="What would you like to do today?"
            aria-label="Ask Nova"
          />
          <button
            onClick={() => handoff(prompt || "Help me get started")}
            aria-label="Send to Nova"
          >
            <Icon name="send" size={18} />
          </button>
        </div>
        <div className="prompt-chips">
          {suggestions.map((item) => (
            <button key={item} onClick={() => handoff(item)}>
              {item}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

const exploreCards = [
  {
    title: "Guilds",
    desc: "Find your people and grow together.",
    icon: "layers",
    tone: "indigo",
    path: "/guilds",
    action: "Explore Guilds",
  },
  {
    title: "Join for Tea",
    desc: "Start meaningful conversations.",
    icon: "coffee",
    tone: "green",
    path: "/tea",
    tag: "Preview",
  },
  {
    title: "Game Rooms",
    desc: "Take a break and play together.",
    icon: "gamepad",
    tone: "pink",
    path: "/games",
    tag: "Live",
  },
  {
    title: "Events",
    desc: "See what’s happening around DGS.",
    icon: "calendar",
    tone: "orange",
    path: "/events",
    action: "Explore Events",
  },
];

function Explore() {
  return (
    <section>
      <SectionHeader
        title="Explore GrowSphere"
        action="Discover more"
        onAction={() => navigate("/discover")}
      />
      <div className="explore-grid">
        {exploreCards.map((card) => (
          <button
            className={`explore-card ${card.tone}`}
            key={card.title}
            onClick={() => travelTo(card.path)}
          >
            <span className="explore-icon">
              <Icon name={card.icon} size={23} />
            </span>
            {card.tag && <em>{card.tag}</em>}
            <h3>{card.title}</h3>
            <p>{card.desc}</p>
            <span className="card-link">
              {card.action || "Take a look"}
              <Icon name="arrow" size={15} />
            </span>
            <i className="card-shape" />
          </button>
        ))}
      </div>
    </section>
  );
}

function LearningCard() {
  return (
    <section>
      <SectionHeader eyebrow="Continue your journey" title="Pick up where you left off" />
      <article className="learning-card">
        <div className="course-art">
          <div className="course-orbit">
            <span />
            <i />
            <b />
          </div>
          <small>COHORT 01</small>
        </div>
        <div className="course-content">
          <div className="course-top">
            <span>AI & Generative AI Guild</span>
            <em>40% complete</em>
          </div>
          <h3>Agentic AI Engineering — Cohort 01</h3>
          <p>
            Next: <strong>Tools, Functions & MCP Fundamentals</strong>
          </p>
          <div className="course-progress">
            <div className="progress">
              <i style={{ width: "40%" }} />
            </div>
            <small>4 of 10 modules</small>
          </div>
          <div className="course-footer">
            <span>
              <Icon name="clock" size={16} />
              20 minutes
            </span>
            <button
              className="primary-button"
              onClick={() => navigate("/guilds/guild-ai-generative-ai")}
            >
              <Icon name="play" size={16} />
              Continue learning
            </button>
          </div>
        </div>
      </article>
    </section>
  );
}

function Recommendations() {
  return (
    <section>
      <SectionHeader
        eyebrow="Picked for you"
        title="Opportunities worth exploring"
        action="See all"
        onAction={() => navigate("/discover")}
      />
      <div className="recommendation-grid">
        {recommendations.map((rec, index) => (
          <article className={`recommendation-card variant-${index + 1}`} key={rec.id}>
            <div className="recommendation-top">
              <span className="rec-icon" style={{ color: rec.color, background: `${rec.color}14` }}>
                <Icon name={rec.icon} size={21} />
              </span>
              <span className="ai-label">
                <Icon name="sparkles" size={12} />
                Recommended
              </span>
            </div>
            <small>{rec.type}</small>
            <h3>{rec.title}</h3>
            <p>{rec.reason}</p>
            <button
              onClick={() =>
                navigate(rec.type === "Guild" ? "/guilds/guild-data-engineering" : "/discover")
              }
            >
              {rec.action}
              <Icon name="arrow" size={15} />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function Feed() {
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  return (
    <section className="feed-section">
      <SectionHeader
        eyebrow="Around your community"
        title="Latest activity"
        action="View community"
        onAction={() => navigate("/communities")}
      />
      <div className="feed-list">
        {feed.map((item) => (
          <article className="feed-item" key={item.id}>
            <Avatar initials={item.initials} tone={item.tone} />
            <div className="feed-content">
              <div className="feed-meta">
                <strong>{item.actor}</strong>
                <span>{item.meta}</span>
              </div>
              <p>
                <strong>{item.text}</strong> {item.detail}
              </p>
              <div className={`feed-highlight highlight-${item.tone}`}>
                <span>
                  <Icon name={item.icon} size={25} />
                </span>
                <div>
                  <small>Community highlight</small>
                  <strong>{item.text.replace(".", "")}</strong>
                </div>
              </div>
              <div className="feed-actions">
                <button
                  className={liked[item.id] ? "liked" : ""}
                  onClick={() => setLiked((old) => ({ ...old, [item.id]: !old[item.id] }))}
                >
                  <Icon name="heart" size={17} />
                  {item.reactions + (liked[item.id] ? 1 : 0)}
                </button>
                <button>
                  <Icon name="message" size={17} />
                  {item.comments}
                </button>
                <button className="view-detail">
                  View details
                  <Icon name="arrow" size={14} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Upcoming() {
  return (
    <section className="panel-card agenda-card">
      <SectionHeader
        title="Upcoming activities"
        action="View all"
        onAction={() => navigate("/events")}
      />
      <div className="agenda-list">
        {activities.map((activity) => (
          <button key={activity.id} onClick={() => navigate("/events")}>
            <span className="date-tile">
              <strong>{activity.day}</strong>
              <small>{activity.month}</small>
            </span>
            <span className="agenda-copy">
              <strong>{activity.title}</strong>
              <small>{activity.source}</small>
              <em>
                <Icon
                  name={activity.mode === "Virtual" || activity.mode === "Online" ? "wifi" : "user"}
                  size={12}
                />
                {activity.mode} · {activity.status}
              </em>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Journey() {
  const stats = [
    ["3", "Guilds joined"],
    ["4", "Learning activities"],
    ["3", "Contributions"],
    ["5", "Achievements"],
  ];
  return (
    <section className="panel-card journey-card">
      <div className="journey-head">
        <div>
          <span>Your engagement journey</span>
          <h3>Growing through participation</h3>
        </div>
        <span className="journey-symbol">
          <Icon name="activity" size={21} />
        </span>
      </div>
      <p>
        Personal activity counts to help you celebrate your journey — never a performance score.
      </p>
      <div className="journey-stats">
        {stats.map(([value, label]) => (
          <div key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <button className="text-button" onClick={() => navigate("/profile")}>
        View my profile
        <Icon name="arrow" size={15} />
      </button>
    </section>
  );
}

function Achievements() {
  return (
    <section className="panel-card achievements-card">
      <SectionHeader
        title="Recent achievements"
        action="View all"
        onAction={() => navigate("/achievements")}
      />
      <div className="badge-grid">
        {achievements.map((achievement) => (
          <button
            key={achievement.id}
            title={achievement.name}
            onClick={() => navigate("/achievements")}
          >
            <span className={`badge-art ${achievement.tone}`}>
              <i />
              <Icon name={achievement.icon} size={21} />
            </span>
            <small>{achievement.name}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

function CommunitySpotlight() {
  return (
    <section className="community-spotlight">
      <div className="community-art">
        <span>04</span>
        <i />
        <b />
      </div>
      <div className="community-copy">
        <small>Your community</small>
        <h3>Community 04</h3>
        <p>
          <strong>Next up:</strong> Sports Tournament · Dec 18
        </p>
        <button onClick={() => navigate("/communities")}>
          View community
          <Icon name="arrow" size={15} />
        </button>
      </div>
    </section>
  );
}

function QuickAI() {
  const suggestions = [
    "Discover a mentor",
    "Find a relevant Guild activity",
    "Check pending organisational forms",
  ];
  const open = (value: string) => {
    openNova(value);
  };
  return (
    <section className="quick-ai">
      <div>
        <span>
          <Icon name="sparkles" size={17} />
        </span>
        <div>
          <small>Need a hand?</small>
          <h3>Ask Nova</h3>
        </div>
      </div>
      {suggestions.map((suggestion) => (
        <button key={suggestion} onClick={() => open(suggestion)}>
          {suggestion}
          <Icon name="chevron" size={14} />
        </button>
      ))}
    </section>
  );
}

export function Home() {
  const prototype = usePrototypeState();
  const homeGuilds = directoryGuilds.filter((guild) => prototype.membershipIds.includes(guild.id));
  const traveling = useTraveling();
  const firstName = personaById(prototype.activePersonaId).name.split(" ")[0];
  return (
    <main className={`home-page has-office ${traveling ? "is-traveling" : ""}`}>
      <div className="welcome-row">
        <div>
          <span className="eyebrow">THURSDAY, 12 DECEMBER</span>
          <h1>Good morning, {firstName}!</h1>
          <p>Something new to explore, someone new to meet, and another opportunity to grow.</p>
        </div>
        <span className="work-mode">
          <i />
          <Icon name="wifi" size={15} />
          Working remotely
        </span>
      </div>
      <CopilotHero />
      <Explore />
      <div className="content-columns">
        <div className="main-column">
          <section>
            <SectionHeader
              eyebrow="Your communities"
              title="My Guilds"
              action="View all my Guilds"
              onAction={() => navigate("/guilds")}
            />
            {homeGuilds.length ? (
              <GuildStackDeck joined={homeGuilds} variant="home" />
            ) : (
              <div className="home-guilds-empty">
                <p>You haven’t joined a Guild yet.</p>
                <button type="button" onClick={() => navigate("/discover")}>
                  Discover Guilds <Icon name="arrow" size={15} />
                </button>
              </div>
            )}
          </section>
          <LearningCard />
          <Recommendations />
          <Feed />
        </div>
        <aside className="right-column">
          <Upcoming />
          <Journey />
          <Achievements />
          <CommunitySpotlight />
          <QuickAI />
        </aside>
      </div>
    </main>
  );
}

export function Placeholder({ path }: { path: string }) {
  const basePath = path.startsWith("/guilds/") ? "/guilds" : path.split("?")[0];
  const detail = routeDetails[basePath] || routeDetails["/guilds"];
  const prompt =
    new URLSearchParams(window.location.search).get("prompt") ||
    sessionStorage.getItem("growsphere-copilot-prompt");
  const guild = path.startsWith("/guilds/") ? guilds.find((g) => path.includes(g.id)) : null;
  return (
    <main className="placeholder-page">
      <div className="placeholder-breadcrumb">
        <button onClick={() => navigate("/home")}>Home</button>
        <Icon name="chevron" size={14} />
        <span>{guild?.name || detail.title}</span>
      </div>
      <div className="placeholder-card">
        <div className="placeholder-orbit">
          <span />
          <i />
          <b />
          <div>
            <Icon name={guild?.icon || detail.icon} size={36} />
          </div>
        </div>
        <span className="status-pill">{detail.status}</span>
        <h1>{guild?.name || detail.title}</h1>
        <p>
          {guild
            ? `${guild.category} community · ${guild.xp} Guild XP · ${guild.level}`
            : detail.description}
        </p>
        {basePath === "/copilot" && prompt && (
          <div className="handoff-message">
            <Icon name="sparkles" size={18} />
            <div>
              <small>Your request is ready</small>
              <strong>{prompt}</strong>
            </div>
          </div>
        )}
        <div className="placeholder-note">
          <Icon name="sparkles" size={18} />
          <div>
            <strong>This experience is part of the GrowSphere roadmap.</strong>
            <span>
              The route and shared application shell are ready for a detailed experience in the next
              design level.
            </span>
          </div>
        </div>
        <button className="primary-button" onClick={() => navigate("/home")}>
          <Icon name="home" size={17} />
          Back to Home
        </button>
      </div>
    </main>
  );
}

function MobileNav({ path }: { path: string }) {
  const items = [
    ["Home", "home", "/home"],
    ["Discover", "compass", "/discover"],
    ["My Guilds", "layers", "/guilds"],
    ["Profile", "user", "/profile"],
  ];
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {items.map(([label, icon, route]) => (
        <button
          key={route}
          className={
            path === route || (route === "/guilds" && path.startsWith("/guilds")) ? "active" : ""
          }
          onClick={() => navigate(route)}
        >
          <Icon name={icon} size={20} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

export default function App() {
  const rawPathname = usePathname();
  const pathname = stripProxyPrefix(rawPathname);
  const search = useSearchParams().toString();
  const path = search ? `${pathname}?${search}` : pathname;
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Home (and /copilot, which shows Home) has the 3D office instead of the plane and reveals.
  const isHome = pathname === "/home" || pathname.startsWith("/copilot");
  useScrollReveal(pathname, !isHome);
  useEffect(() => {
    setNavigator(router);
    return () => setNavigator(null);
  }, [router]);
  useEffect(() => {
    void prototypeStore.ensureLivePersona();
  }, []);
  useEffect(() => {
    if (pathname === "/") router.replace(proxyPrefix() + "/home");
  }, [pathname, router]);
  return (
    <div className={`app-shell ${collapsed ? "shell-collapsed" : ""}`}>
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        closeMobile={() => setMobileOpen(false)}
        path={pathname}
      />
      <div className="app-main">
        <Header path={pathname} onMenu={() => setMobileOpen(true)} />
        {pathname === "/home" || pathname === "/" || pathname.startsWith("/copilot") ? (
          <Home />
        ) : (
          <ModuleRouter path={path} fallback={<Placeholder path={path} />} />
        )}
      </div>
      <MobileNav path={pathname} />
      <NovaCompanion path={path} />
    </div>
  );
}
