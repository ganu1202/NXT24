// Smoke test: every GrowSphere screen renders inside the shell without crashing,
// and navigate() goes through the Next.js router.
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), pathname: "/home", search: "" }));

vi.mock("next/navigation", () => ({
  usePathname: () => router.pathname,
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(router.search),
}));

import App, { Home, Placeholder } from "./App";
import { GuildWorkspace } from "./GuildWorkspace";
import {
  AchievementsPage,
  CommunitiesPage,
  DiscoverPage,
  EventsPage,
  GamesPage,
  InsightsPage,
  MyGuildsPage,
  ProfilePage,
  RewardsPage,
  SettingsPage,
  TeaPage,
} from "./Modules";
import { directoryGuilds } from "./level2Data";
import { prototypeStore } from "./store";

const guildId = directoryGuilds[0].id;

const screens: [string, ReactElement][] = [
  ["/home", <Home key="home" />],
  ["/discover", <DiscoverPage key="discover" />],
  ["/guilds", <MyGuildsPage key="guilds" />],
  [`/guilds/${guildId}/overview`, <GuildWorkspace key="ws" path={`/guilds/${guildId}/overview`} />],
  ["/copilot", <Home key="copilot" />],
  ["/profile", <ProfilePage key="profile" />],
  ["/achievements", <AchievementsPage key="achievements" />],
  ["/rewards", <RewardsPage key="rewards" />],
  ["/insights", <InsightsPage key="insights" />],
  ["/communities", <CommunitiesPage key="communities" />],
  ["/events", <EventsPage key="events" />],
  ["/tea", <TeaPage key="tea" />],
  ["/games", <GamesPage key="games" />],
  ["/settings", <SettingsPage key="settings" />],
  ["/roadmap", <Placeholder key="placeholder" path="/roadmap" />],
];

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  router.push.mockClear();
  window.scrollTo = vi.fn();
});

describe("GrowSphere screens", () => {
  it.each(screens)("renders %s inside the shell", (path, page) => {
    router.pathname = path;
    router.search = "";
    const { container } = render(<App>{page}</App>);
    expect(container.querySelector(".app-shell")).not.toBeNull();
    expect(container.querySelector(".app-main")!.children.length).toBeGreaterThan(1);
    // Nested interactive elements are invalid HTML and break hydration.
    expect(container.querySelector("button button, button a, a button, a a")).toBeNull();
  });

  it("Nova's avatars use the Figma face, not a 3D sphere", () => {
    router.pathname = "/home";
    const { container } = render(
      <App>
        <Home />
      </App>,
    );
    expect(container.querySelector(".copilot-hero > .nova-avatar .nova-face")).not.toBeNull();
    expect(container.querySelector(".nova-avatar canvas")).toBeNull();
  });

  it("/copilot opens the Nova companion", () => {
    router.pathname = "/copilot";
    router.search = "prompt=Help";
    const { container } = render(
      <App>
        <Home />
      </App>,
    );
    expect(container.querySelector("[class*='nova']")).not.toBeNull();
  });

  it("sidebar navigation uses the Next.js router", async () => {
    router.pathname = "/home";
    render(
      <App>
        <Home />
      </App>,
    );
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    await userEvent.click(nav.querySelector("button:nth-of-type(2)") as HTMLElement);
    expect(router.push).toHaveBeenCalledWith("/discover", { scroll: false });
  });

  it("Discover's swipe deck joins on Join and takes it back on Undo", async () => {
    router.pathname = "/discover";
    const user = userEvent.setup();
    render(
      <App>
        <DiscoverPage />
      </App>,
    );
    const deck = screen.getByRole("group", { name: "Guilds to explore" });
    const top = deck.querySelector("[data-top]")!.getAttribute("aria-label")!;
    const guild = directoryGuilds.find((item) => top.startsWith(item.name))!;
    expect(prototypeStore.get().membershipIds).not.toContain(guild.id);
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(prototypeStore.get().membershipIds).toContain(guild.id);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(prototypeStore.get().membershipIds).not.toContain(guild.id);
  });

  it("My Guilds shows a swipeable deck of joined Guilds", async () => {
    router.pathname = "/guilds";
    const user = userEvent.setup();
    const { container } = render(
      <App>
        <MyGuildsPage />
      </App>,
    );
    const joined = prototypeStore.get().membershipIds;
    expect(container.querySelectorAll(".stack-guild-card")).toHaveLength(joined.length);
    const first = directoryGuilds.find((item) => item.id === joined[0])!;
    await user.click(screen.getByRole("button", { name: new RegExp(`Open ${first.name}`) }));
    expect(router.push).toHaveBeenCalledWith(`/guilds/${first.id}`, { scroll: false });
  });

  it("Home cards slide away, then open their page", async () => {
    router.pathname = "/home";
    const user = userEvent.setup();
    const { container } = render(
      <App>
        <Home />
      </App>,
    );
    expect(container.querySelector("canvas.card-object")).toBeNull();
    const tea = [...container.querySelectorAll<HTMLElement>(".explore-card")].find((c) => c.textContent?.includes("Join for Tea"))!;
    await user.click(tea);
    expect(container.querySelector(".home-page.is-traveling")).not.toBeNull();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/tea", { scroll: false }));
  });

  it("pages have no 3D office behind them", () => {
    router.pathname = "/events";
    const { container } = render(
      <App>
        <EventsPage />
      </App>,
    );
    expect(container.querySelector(".world-backdrop")).toBeNull();
  });
});
