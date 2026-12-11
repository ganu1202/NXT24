"use client";

import { useEffect, useRef, useState } from "react";
import { API_WS_URL, logClientEvent } from "./api";

type Card = { color: string | null; value: string };
type PlayerInfo = { id: string; name: string; hand_count: number; is_turn: boolean };
type RoundHand = { name: string; cards_left: number };

const COLOR_STYLES: Record<string, string> = {
  red: "bg-red-500 text-white",
  yellow: "bg-amber-400 text-black",
  green: "bg-green-500 text-white",
  blue: "bg-blue-500 text-white",
};

function cardLabel(card: Card): string {
  if (card.value === "skip") return "⊘";
  if (card.value === "reverse") return "⇄";
  if (card.value === "draw2") return "+2";
  if (card.value === "wild") return "W";
  if (card.value === "wild4") return "+4";
  return card.value;
}

function CardFace({ card, onClick, disabled }: { card: Card; onClick?: () => void; disabled?: boolean }) {
  const isWild = card.value === "wild" || card.value === "wild4";
  const colorClass = card.color ? COLOR_STYLES[card.color] : "bg-neutral-800 text-white";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !onClick}
      className={`flex h-20 w-14 shrink-0 flex-col items-center justify-center rounded-lg border-2 border-black/10 text-lg font-bold shadow-sm transition-transform dark:border-white/10 ${colorClass} ${
        onClick && !disabled ? "cursor-pointer hover:-translate-y-1" : ""
      } ${isWild ? "bg-gradient-to-br from-red-500 via-green-500 to-blue-500" : ""}`}
    >
      {cardLabel(card)}
    </button>
  );
}

export function UnoGame({ code, displayName }: { code: string; displayName: string }) {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [players, setPlayers] = useState<PlayerInfo[]>([]);
  const [hand, setHand] = useState<Card[]>([]);
  const [topCard, setTopCard] = useState<Card | null>(null);
  const [activeColor, setActiveColor] = useState<string | null>(null);
  const [isYourTurn, setIsYourTurn] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [drawPileCount, setDrawPileCount] = useState(0);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingWildIndex, setPendingWildIndex] = useState<number | null>(null);
  const [roundResult, setRoundResult] = useState<{ winnerName: string; points: number; hands: RoundHand[] } | null>(
    null
  );
  const [systemMessages, setSystemMessages] = useState<string[]>([]);

  useEffect(() => {
    const ws = new WebSocket(`${API_WS_URL}/ws/uno/${code}?name=${encodeURIComponent(displayName)}`);
    wsRef.current = ws;

    logClientEvent(code, "uno", "connecting", { displayName });
    ws.onopen = () => {
      setConnected(true);
      logClientEvent(code, "uno", "ws_open");
    };
    ws.onclose = (e) => {
      setConnected(false);
      logClientEvent(code, "uno", "ws_close", { code: e.code, reason: e.reason });
    };
    ws.onerror = () => logClientEvent(code, "uno", "ws_error");

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      logClientEvent(code, "uno", `recv_${msg.type}`, msg);
      switch (msg.type) {
        case "players":
          setPlayers(msg.players);
          break;
        case "state":
          setHand(msg.hand);
          setTopCard(msg.top_card);
          setActiveColor(msg.active_color);
          setIsYourTurn(msg.is_your_turn);
          setHasDrawn(msg.has_drawn);
          setDrawPileCount(msg.draw_pile_count);
          setActive(msg.active);
          if (msg.active) setRoundResult(null);
          break;
        case "round_over":
          setRoundResult({ winnerName: msg.winner_name, points: msg.points, hands: msg.hands });
          break;
        case "game_ended":
          setRoundResult(null);
          setSystemMessages((m) => [...m, `${msg.by} ended the game.`]);
          break;
        case "player_left":
          setSystemMessages((m) => [...m, `${msg.name} left the game.`]);
          break;
        case "error":
          setError(msg.message);
          setTimeout(() => setError(null), 3500);
          break;
      }
    };

    return () => ws.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  function send(data: unknown) {
    wsRef.current?.send(JSON.stringify(data));
  }

  function handlePlay(index: number) {
    const card = hand[index];
    if (!card) return;
    if (card.value === "wild" || card.value === "wild4") {
      setPendingWildIndex(index);
      return;
    }
    send({ type: "play_card", index });
  }

  function chooseWildColor(color: string) {
    if (pendingWildIndex === null) return;
    send({ type: "play_card", index: pendingWildIndex, chosen_color: color });
    setPendingWildIndex(null);
  }

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between border-b border-black/10 pb-3 dark:border-white/10">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🎴</span>
          <h2 className="font-semibold">UNO</h2>
        </div>
        <div className="flex items-center gap-3">
          {active && (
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

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </p>
      )}

      {!active && !roundResult && (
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
          {players.length < 2 && (
            <p className="mb-3 text-sm text-amber-600 dark:text-amber-400">
              UNO needs at least 2 players — invite someone else to join.
            </p>
          )}
          {players.length > 10 && (
            <p className="mb-3 text-sm text-amber-600 dark:text-amber-400">
              UNO supports at most 10 players — this room is over the limit.
            </p>
          )}
          <button className="btn-primary" disabled={players.length < 2} onClick={() => send({ type: "start_game" })}>
            Start Game
          </button>
          {systemMessages.length > 0 && (
            <p className="mt-3 text-xs text-neutral-500">{systemMessages[systemMessages.length - 1]}</p>
          )}
        </div>
      )}

      {roundResult && (
        <div className="rounded-lg bg-indigo-50 p-4 text-center dark:bg-indigo-500/10">
          <p className="mb-2 font-medium">🏆 {roundResult.winnerName} wins the round! (+{roundResult.points} pts)</p>
          <ol className="space-y-1 text-sm">
            {roundResult.hands.map((h) => (
              <li key={h.name}>
                {h.name} — {h.cards_left} card{h.cards_left === 1 ? "" : "s"} left
              </li>
            ))}
          </ol>
          <button className="btn-primary mt-3" onClick={() => send({ type: "start_game" })}>
            Play Again
          </button>
        </div>
      )}

      {active && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
            {players.map((p) => (
              <span
                key={p.id}
                className={`rounded-full px-3 py-1 ${
                  p.is_turn
                    ? "bg-indigo-600 text-white"
                    : "bg-black/5 text-neutral-600 dark:bg-white/10 dark:text-neutral-300"
                }`}
              >
                {p.is_turn && "▶ "}
                {p.name} ({p.hand_count})
              </span>
            ))}
          </div>

          <div className="flex items-center justify-center gap-6">
            <div className="text-center">
              <p className="mb-1 text-xs text-neutral-500">Draw pile ({drawPileCount})</p>
              <button
                onClick={() => send({ type: "draw_card" })}
                disabled={!isYourTurn || hasDrawn}
                className="flex h-20 w-14 items-center justify-center rounded-lg border-2 border-dashed border-black/20 text-xs font-medium disabled:opacity-40 dark:border-white/20"
              >
                Draw
              </button>
            </div>
            <div className="text-center">
              <p className="mb-1 text-xs text-neutral-500">
                Top card {activeColor && <span className="capitalize">· {activeColor}</span>}
              </p>
              {topCard && <CardFace card={topCard} />}
            </div>
            {isYourTurn && hasDrawn && (
              <button onClick={() => send({ type: "pass_turn" })} className="btn-secondary text-xs">
                Pass turn
              </button>
            )}
          </div>

          {isYourTurn && (
            <p className="text-center text-sm font-medium text-indigo-600 dark:text-indigo-400">Your turn!</p>
          )}

          <div className="flex flex-wrap justify-center gap-2 border-t border-black/10 pt-3 dark:border-white/10">
            {hand.map((card, i) => (
              <CardFace key={i} card={card} onClick={isYourTurn ? () => handlePlay(i) : undefined} />
            ))}
          </div>

          {pendingWildIndex !== null && (
            <div className="flex items-center justify-center gap-2 rounded-lg bg-black/5 p-3 dark:bg-white/5">
              <span className="text-sm">Choose a color:</span>
              {["red", "yellow", "green", "blue"].map((c) => (
                <button
                  key={c}
                  onClick={() => chooseWildColor(c)}
                  className={`h-8 w-8 rounded-full border border-black/20 ${COLOR_STYLES[c]}`}
                  title={c}
                />
              ))}
              <button onClick={() => setPendingWildIndex(null)} className="text-xs text-neutral-500 hover:underline">
                Cancel
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
