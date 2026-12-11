import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({
  push: vi.fn(),
  pathname: "/tea",
  search: "",
}));
vi.mock("next/navigation", () => ({
  usePathname: () => router.pathname,
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(router.search),
}));

import App from "../App";
import { prototypeStore } from "../store";
import {
  matchesFor,
  sharedTimes,
  teaCalendarFile,
  teaPerson,
  upcomingWorkdays,
} from "./teaData";
import { teaStore } from "./teaStore";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  teaStore.clear();
  prototypeStore.reset();
  prototypeStore.update((state) => ({
    ...state,
    interestedTopicIds: [],
    skippedTopicIds: [],
  }));
  router.push.mockClear();
  router.pathname = "/tea";
  window.scrollTo = vi.fn();
});

describe("Join for Tea data", () => {
  it("offers the next five working days", () => {
    // Friday 11 December 2026 -> Mon 14 … Fri 18 December.
    const days = upcomingWorkdays(new Date(2026, 11, 11, 9, 0));
    expect(days.map((day) => day.getDate())).toEqual([14, 15, 16, 17, 18]);
    expect(days.every((day) => day.getDay() >= 1 && day.getDay() <= 5)).toBe(
      true,
    );
  });

  it("only offers times both people are free, minus booked ones", () => {
    const kamya = teaPerson("18e90086-b694-4322-bb3a-341fc91c4840")!;
    const monday = new Date(2026, 11, 14);
    expect(sharedTimes(kamya, monday)).toEqual(["10:30", "14:00", "16:00"]);
    const booked = new Date(2026, 11, 14, 14, 0).toISOString();
    expect(sharedTimes(kamya, monday, [booked])).toEqual(["10:30", "16:00"]);
  });

  it("matches people who chose the same topic", () => {
    expect(
      matchesFor("topic-photography").map((person) => person.firstName),
    ).toEqual(["Xalak", "Shravya"]);
  });

  it("builds a calendar file for the tea", () => {
    const file = teaCalendarFile({
      id: "tea-1",
      start: "2026-12-14T09:00:00.000Z",
      minutes: 30,
      title: "Tea with Kamya Bandi: AI, agents; work",
      description: "Line one\nLine two",
      location: "Virtual",
    });
    expect(file).toContain("BEGIN:VEVENT");
    expect(file).toContain("DTSTART:20261214T090000Z");
    expect(file).toContain("DTEND:20261214T093000Z");
    expect(file).toContain(
      "SUMMARY:Tea with Kamya Bandi: AI\\, agents\\; work",
    );
    expect(file).toContain("DESCRIPTION:Line one\\nLine two");
    expect(file.split("\r\n").length).toBeGreaterThan(10);
  });
});

describe("Join for Tea flow", () => {
  it("swipes an interest, matches, schedules and connects", async () => {
    const user = userEvent.setup();
    render(<App />);

    // Step 1: join the first topic, skip the next one, then undo the skip.
    expect(
      screen.getByRole("button", { name: /See who shares them/ }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Interest" }));
    expect(prototypeStore.get().interestedTopicIds).toEqual(["topic-ai-work"]);
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(prototypeStore.get().skippedTopicIds).toEqual(["topic-photography"]);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(prototypeStore.get().skippedTopicIds).toEqual([]);
    expect(
      screen.getByRole("button", {
        name: "Remove Will AI agents change how we work?",
      }),
    ).toBeInTheDocument();

    // Step 2: people who share the interest.
    await user.click(
      screen.getByRole("button", { name: /See who shares them/ }),
    );
    expect(
      screen.getByRole("heading", { name: "People who share your interests" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Kamya Bandi")).toBeInTheDocument();
    expect(screen.getByText("Dev Badal")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /Pick a time with Kamya/ }),
    );

    // Step 3: a shared time, then the invitation.
    expect(
      screen.getByRole("heading", { name: "Pick a time with Kamya" }),
    ).toBeInTheDocument();
    const send = screen.getByRole("button", { name: /Send tea invitation/ });
    expect(send).toBeDisabled();
    const calendar = screen.getByRole("group", { name: "Shared free times" });
    await user.click(within(calendar).getAllByRole("button")[0]);
    await user.click(send);

    // Step 4: invitation sent, then accepted, then a conversation.
    expect(
      screen.getByRole("heading", { name: "Tea with Kamya Bandi" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Invitation sent")).toBeInTheDocument();
    expect(screen.getByText("Kamya is replying…")).toBeInTheDocument();
    await waitFor(
      () => expect(screen.getByText("Kamya accepted")).toBeInTheDocument(),
      {
        timeout: 4000,
      },
    );
    expect(screen.getByText(/Yes, I'd love that/)).toBeInTheDocument();
    expect(teaStore.all()[0]).toMatchObject({
      personId: "18e90086-b694-4322-bb3a-341fc91c4840",
      topicId: "topic-ai-work",
      status: "accepted",
    });

    await user.click(
      screen.getByRole("button", { name: /Which task would you happily hand/ }),
    );
    await user.click(screen.getByRole("button", { name: "Send message" }));
    const thread = document.querySelector(".tea-chat-messages")!;
    expect(thread.lastElementChild?.className).toBe("from-me");
    expect(thread.lastElementChild?.textContent).toContain(
      "Which task would you happily hand",
    );
    expect(teaStore.all()[0].messages.at(-1)).toMatchObject({ from: "me" });

    // The tea is listed, and the match now shows it as booked.
    expect(
      screen.getByRole("heading", { name: "Your teas" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
  }, 15000);

  it("goes back to the first step when Join for Tea is clicked in the sidebar", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/tea");
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Interest" }));
    await user.click(
      screen.getByRole("button", { name: /See who shares them/ }),
    );
    expect(
      screen.getByRole("heading", { name: "People who share your interests" }),
    ).toBeInTheDocument();

    const sidebarLink = document.querySelector<HTMLButtonElement>(
      '.side-nav button[aria-current="page"]',
    )!;
    expect(sidebarLink.textContent).toContain("Join for Tea");
    await user.click(sidebarLink);

    expect(
      screen.getByRole("heading", { name: "What would you enjoy talking about?" }),
    ).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("keeps the matches step locked until an interest is joined", () => {
    render(<App />);
    expect(
      screen.getByRole("button", { name: /Meet your matches/ }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: /Pick a time/ })).toBeDisabled();
  });
});
