"use client";

import { useEffect, useRef, useState } from "react";
import { API_WS_URL, logClientEvent } from "./api";
import { ScribbleLogo } from "./ScribbleLogo";

type PlayerInfo = { id: string; name: string; score: number; is_drawer: boolean };
type ChatMessage = { kind: "chat" | "system"; name?: string; text: string };

const COLORS = ["#111827", "#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ffffff"];

type DrawPoint = { x: number; y: number };
type DrawEvent =
  | { kind: "start"; point: DrawPoint; color: string; size: number }
  | { kind: "move"; point: DrawPoint }
  | { kind: "clear" };

export function ScribbleGame({ code, displayName }: { code: string; displayName: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const drawingRef = useRef(false);

  const [connected, setConnected] = useState(false);
  const [players, setPlayers] = useState<PlayerInfo[]>([]);
  const [phase, setPhase] = useState<"lobby" | "round" | "round_end" | "game_over">("lobby");
  const [needsMorePlayers, setNeedsMorePlayers] = useState(false);
  const [isDrawer, setIsDrawer] = useState(false);
  const [drawerName, setDrawerName] = useState<string | null>(null);
  const [wordDisplay, setWordDisplay] = useState("");
  const [timeLeft, setTimeLeft] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [guess, setGuess] = useState("");
  const [guessedThisRound, setGuessedThisRound] = useState(false);
  const [revealedWord, setRevealedWord] = useState<string | null>(null);
  const [finalScores, setFinalScores] = useState<{ name: string; score: number }[] | null>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [brushSize, setBrushSize] = useState(4);

  useEffect(() => {
    const ws = new WebSocket(`${API_WS_URL}/ws/game/${code}?name=${encodeURIComponent(displayName)}`);
    wsRef.current = ws;

    logClientEvent(code, "scribble", "connecting", { displayName });
    ws.onopen = () => {
      setConnected(true);
      logClientEvent(code, "scribble", "ws_open");
    };
    ws.onclose = (e) => {
      setConnected(false);
      logClientEvent(code, "scribble", "ws_close", { code: e.code, reason: e.reason });
    };
    ws.onerror = () => logClientEvent(code, "scribble", "ws_error");

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      logClientEvent(code, "scribble", `recv_${msg.type}`, msg);
      switch (msg.type) {
        case "players":
          setPlayers(msg.players);
          if (msg.players.length >= 2) setNeedsMorePlayers(false);
          break;
        case "waiting":
          setNeedsMorePlayers(true);
          break;
        case "round_start":
          clearCanvas();
          setRevealedWord(null);
          setGuessedThisRound(false);
          setNeedsMorePlayers(false);
          setPhase("round");
          setTimeLeft(msg.duration);
          if (msg.is_drawer) {
            setIsDrawer(true);
            setDrawerName(displayName);
            setWordDisplay(msg.word);
          } else {
            setIsDrawer(false);
            setDrawerName(msg.drawer_name);
            setWordDisplay("_ ".repeat(msg.word_length).trim());
          }
          break;
        case "draw":
          applyRemoteDraw(msg.data as DrawEvent);
          break;
        case "chat":
          setMessages((m) => [...m, { kind: "chat", name: msg.name, text: msg.text }]);
          break;
        case "correct":
          setMessages((m) => [...m, { kind: "system", text: `${msg.name} guessed the word!` }]);
          if (msg.name === displayName) setGuessedThisRound(true);
          break;
        case "round_end":
          setPhase("round_end");
          setRevealedWord(msg.word);
          break;
        case "game_over":
          setPhase("game_over");
          setFinalScores(msg.scores);
          break;
        case "game_ended":
          setPhase("lobby");
          setFinalScores(null);
          setMessages((m) => [...m, { kind: "system", text: `${msg.by} ended the game.` }]);
          break;
        case "player_left":
          setMessages((m) => [...m, { kind: "system", text: `${msg.name} left the game.` }]);
          break;
      }
    };

    return () => ws.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  useEffect(() => {
    if (phase !== "round" || timeLeft <= 0) return;
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, timeLeft]);

  function send(data: unknown) {
    wsRef.current?.send(JSON.stringify(data));
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function applyRemoteDraw(data: DrawEvent) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    if (data.kind === "clear") {
      clearCanvas();
      return;
    }
    const x = data.point.x * canvas.width;
    const y = data.point.y * canvas.height;
    if (data.kind === "start") {
      ctx.beginPath();
      ctx.strokeStyle = data.color;
      ctx.lineWidth = data.size;
      ctx.lineCap = "round";
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }

  function pointFromEvent(e: React.PointerEvent<HTMLCanvasElement>): DrawPoint {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawer || phase !== "round") return;
    drawingRef.current = true;
    const point = pointFromEvent(e);
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.moveTo(point.x * canvas.width, point.y * canvas.height);
    send({ type: "draw", data: { kind: "start", point, color, size: brushSize } });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !isDrawer) return;
    const point = pointFromEvent(e);
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    ctx.lineTo(point.x * canvas.width, point.y * canvas.height);
    ctx.stroke();
    send({ type: "draw", data: { kind: "move", point } });
  }

  function handlePointerUp() {
    drawingRef.current = false;
  }

  function handleClear() {
    clearCanvas();
    send({ type: "draw", data: { kind: "clear" } });
  }

  const urgentTime = timeLeft <= 10;

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between border-b border-black/10 pb-3 dark:border-white/10">
        <div className="flex items-center gap-2">
          <ScribbleLogo className="h-8 w-8" />
          <h2 className="font-semibold">Scribble</h2>
        </div>
        <div className="flex items-center gap-3">
          {(phase === "round" || phase === "round_end" || phase === "game_over") && (
            <button
              onClick={() => send({ type: "end_game" })}
              className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
            >
              End Game
            </button>
          )}
          <span
            className={`h-2 w-2 rounded-full ${connected ? "bg-green-500" : "bg-neutral-400"}`}
            title={connected ? "Connected" : "Connecting…"}
          />
        </div>
      </div>

      {phase === "lobby" && (
        <div className="py-6 text-center">
          <p className="mb-1 text-sm text-neutral-500">
            {players.length} player{players.length === 1 ? "" : "s"} in the room
          </p>
          <div className="mb-4 flex flex-wrap justify-center gap-2">
            {players.map((p) => (
              <span
                key={p.id}
                className="rounded-full bg-indigo-50 px-3 py-1 text-sm text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
              >
                {p.name}
              </span>
            ))}
          </div>
          {needsMorePlayers && (
            <p className="mb-3 text-sm text-amber-600 dark:text-amber-400">
              Waiting for someone else to join…
            </p>
          )}
          {players.length === 1 && (
            <p className="mb-3 text-sm text-neutral-500">
              You can start solo to try it out — invite others to guess your drawings.
            </p>
          )}
          <button className="btn-primary" disabled={players.length < 1} onClick={() => send({ type: "start_game" })}>
            Start Game
          </button>
        </div>
      )}

      {(phase === "round" || phase === "round_end" || phase === "game_over") && (
        <div className="grid gap-4 md:grid-cols-[1fr_200px]">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
                {isDrawer ? "You are drawing" : `${drawerName} is drawing`}
              </span>
              {phase === "round" && (
                <span
                  className={`badge ${
                    urgentTime
                      ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                      : "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
                  }`}
                >
                  {timeLeft}s
                </span>
              )}
              {phase === "round_end" && <span className="badge bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">Round over</span>}
            </div>

            <p className="mb-2 text-center text-xl font-mono font-semibold tracking-widest">{wordDisplay}</p>

            {phase === "round_end" && revealedWord && (
              <p className="mb-2 text-center text-sm text-neutral-500">
                The word was &quot;{revealedWord}&quot;. Next round starting…
              </p>
            )}

            <canvas
              ref={canvasRef}
              width={640}
              height={420}
              className="w-full rounded-lg border border-black/10 bg-white dark:border-white/10"
              style={{ touchAction: "none", cursor: isDrawer ? "crosshair" : "default" }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
            />

            {isDrawer && phase === "round" ? (
              <div className="mt-2 flex items-center gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className="h-6 w-6 rounded-full border border-black/20"
                    style={{ backgroundColor: c, outline: color === c ? "2px solid #4f46e5" : "none" }}
                  />
                ))}
                <input
                  type="range"
                  min={2}
                  max={16}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                />
                <button onClick={handleClear} className="btn-secondary ml-auto text-xs">
                  Clear
                </button>
              </div>
            ) : (
              <div className="mt-2 h-8" />
            )}

            {phase === "game_over" && finalScores && (
              <div className="mt-4 rounded-lg bg-indigo-50 p-4 text-center dark:bg-indigo-500/10">
                <p className="mb-2 font-medium">🏆 Game over!</p>
                <ol className="space-y-1 text-sm">
                  {finalScores.map((s, i) => (
                    <li key={s.name}>
                      {i + 1}. {s.name} — {s.score} pts
                    </li>
                  ))}
                </ol>
                <button className="btn-primary mt-3" onClick={() => send({ type: "start_game" })}>
                  Play Again
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <ul className="mb-2 space-y-1 text-sm">
              {players
                .slice()
                .sort((a, b) => b.score - a.score)
                .map((p, i) => (
                  <li
                    key={p.id}
                    className={`flex items-center justify-between rounded-md px-2 py-1 ${
                      p.is_drawer
                        ? "bg-indigo-50 dark:bg-indigo-500/10"
                        : "bg-black/5 dark:bg-white/5"
                    }`}
                  >
                    <span className="truncate">
                      {i + 1}. {p.is_drawer && "✏️ "}
                      {p.name}
                    </span>
                    <span className="shrink-0 text-neutral-500">{p.score}</span>
                  </li>
                ))}
            </ul>

            <div
              className="flex-1 space-y-1 overflow-y-auto rounded-md border border-black/10 p-2 text-sm dark:border-white/10"
              style={{ maxHeight: 220, minHeight: 120 }}
            >
              {messages.length === 0 && <p className="text-neutral-400">No messages yet.</p>}
              {messages.map((m, i) => (
                <p key={i} className={m.kind === "system" ? "italic text-green-600 dark:text-green-400" : ""}>
                  {m.kind === "chat" ? (
                    <>
                      <span className="font-medium">{m.name}:</span> {m.text}
                    </>
                  ) : (
                    m.text
                  )}
                </p>
              ))}
            </div>

            {!isDrawer && phase === "round" && !guessedThisRound && (
              <form
                className="mt-2 flex gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (guess.trim()) {
                    send({ type: "guess", text: guess.trim() });
                    setGuess("");
                  }
                }}
              >
                <input
                  value={guess}
                  onChange={(e) => setGuess(e.target.value)}
                  placeholder="Type your guess…"
                  className="field-input flex-1 text-sm"
                />
                <button type="submit" className="btn-secondary text-sm">
                  Send
                </button>
              </form>
            )}
            {!isDrawer && phase === "round" && guessedThisRound && (
              <p className="mt-2 text-center text-sm text-green-600 dark:text-green-400">
                You guessed it! Waiting for others…
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
