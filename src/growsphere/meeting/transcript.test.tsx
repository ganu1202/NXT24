import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveTranscript } from "./LiveTranscript";
import {
  mergeSegments,
  transcriptDownloadUrl,
  transcriptToText,
  useLiveTranscript,
  type TranscriptSegment,
} from "./transcript";

/** Stands in for the browser WebSocket; tests open, message and close it by hand. */
class FakeSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static all: FakeSocket[] = [];
  readyState = FakeSocket.CONNECTING;
  sent: unknown[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    this.readyState = FakeSocket.CLOSED;
    this.onclose?.({ code: 1000, reason: "" });
  }
  open() {
    this.readyState = FakeSocket.OPEN;
    this.onopen?.();
  }
  receive(message: unknown) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  drop() {
    this.readyState = FakeSocket.CLOSED;
    this.onclose?.({ code: 1006, reason: "network" });
  }
}

const latest = () => FakeSocket.all[FakeSocket.all.length - 1];

const seg = (speaker: string, text: string, at: string): TranscriptSegment => ({
  speaker_name: speaker,
  text,
  created_at: at,
});

let history: TranscriptSegment[] = [];
type FetchLike = (
  url: string,
  init?: RequestInit,
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;
const fetchMock = vi.fn<FetchLike>(async () => ({
  ok: true,
  status: 200,
  json: async () => history,
}));
// Transcript loads only (the meeting code also posts diagnostics to /api/client-log).
const historyLoads = () =>
  fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/transcript"))
    .length;

beforeEach(() => {
  FakeSocket.all = [];
  history = [];
  fetchMock.mockClear();
  vi.stubGlobal("WebSocket", FakeSocket);
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("mergeSegments", () => {
  it("keeps time order and drops repeats", () => {
    const a = seg("Priya", "Hello", "2026-12-11T10:00:00Z");
    const b = seg("Alex", "Hi Priya", "2026-12-11T10:00:05Z");
    expect(mergeSegments([b], [a, b])).toEqual([a, b]);
    const same = [a];
    expect(mergeSegments(same, [a])).toBe(same);
  });

  it("formats lines for the AI summary", () => {
    expect(
      transcriptToText([seg("Priya", "Hello", "x"), seg("Alex", "Hi", "y")]),
    ).toBe("Priya: Hello\nAlex: Hi");
  });
});

describe("useLiveTranscript", () => {
  it("loads the history, then adds every broadcast segment once", async () => {
    history = [seg("Priya", "Let's start", "2026-12-11T10:00:00Z")];
    const { result } = renderHook(() =>
      useLiveTranscript("ABC123", "Alex Morgan"),
    );

    expect(latest().url).toMatch(
      /\/ws\/transcript\/ABC123\?name=Alex%20Morgan$/,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/meetings\/ABC123\/transcript$/),
      expect.anything(),
    );
    await waitFor(() => expect(result.current.segments).toHaveLength(1));

    act(() => latest().open());
    expect(result.current.status).toBe("live");
    act(() => {
      // The same line again (overlap with the history), then a new one.
      latest().receive({ type: "segment", ...history[0] });
      latest().receive({
        type: "segment",
        speaker_name: "Alex Morgan",
        text: "Sounds good",
        created_at: "2026-12-11T10:00:09Z",
      });
      latest().receive({ type: "something-else" });
    });
    expect(result.current.segments.map((s) => s.text)).toEqual([
      "Let's start",
      "Sounds good",
    ]);
  });

  it("sends a segment in the documented shape, and does not add it locally", () => {
    const { result } = renderHook(() => useLiveTranscript("ABC123", "Alex"));
    expect(result.current.send("too early")).toBe(false);
    act(() => latest().open());
    let sent = false;
    act(() => {
      sent = result.current.send("  Next item: the demo  ");
    });
    expect(sent).toBe(true);
    expect(latest().sent).toEqual([
      { type: "segment", text: "Next item: the demo" },
    ]);
    expect(result.current.segments).toHaveLength(0);
    expect(result.current.send("   ")).toBe(false);
  });

  it("reconnects after a drop, reloads the history and sends queued speech", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { result } = renderHook(() => useLiveTranscript("ABC123", "Alex"));
    act(() => latest().open());
    const first = latest();

    act(() => first.drop());
    expect(result.current.status).toBe("reconnecting");
    act(() => {
      expect(result.current.send("said while offline", true)).toBe(false);
    });

    act(() => vi.advanceTimersByTime(1000));
    const second = latest();
    expect(second).not.toBe(first);
    const loadsBefore = historyLoads();
    act(() => second.open());
    expect(result.current.status).toBe("live");
    expect(second.sent).toEqual([
      { type: "segment", text: "said while offline" },
    ]);
    expect(historyLoads()).toBe(loadsBefore + 1);
  });

  it("closes the connection when the room is left", () => {
    const { unmount } = renderHook(() => useLiveTranscript("ABC123", "Alex"));
    act(() => latest().open());
    const socket = latest();
    unmount();
    expect(socket.readyState).toBe(FakeSocket.CLOSED);
    expect(FakeSocket.all).toHaveLength(1);
  });
});

describe("LiveTranscript panel", () => {
  it("shows lines, sends typed lines and links the .txt download", async () => {
    const user = userEvent.setup();
    render(<LiveTranscript code="ABC123" displayName="Alex" />);
    act(() => latest().open());

    expect(screen.getByRole("status")).toHaveTextContent("Live");
    expect(screen.getByRole("link", { name: "Download .txt" })).toHaveAttribute(
      "href",
      transcriptDownloadUrl("ABC123"),
    );
    // jsdom has no speech recognition: typing still works.
    expect(
      screen.getByText(/isn't available in this browser/),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("Add a line to the transcript"),
      "Action: Priya sends the deck",
    );
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(latest().sent).toEqual([
      { type: "segment", text: "Action: Priya sends the deck" },
    ]);
    expect(screen.getByLabelText("Add a line to the transcript")).toHaveValue(
      "",
    );

    act(() =>
      latest().receive({
        type: "segment",
        speaker_name: "Alex",
        text: "Action: Priya sends the deck",
        created_at: "2026-12-11T10:01:00Z",
      }),
    );
    expect(
      screen.getByText("Action: Priya sends the deck"),
    ).toBeInTheDocument();
  });
});
