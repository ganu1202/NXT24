"use client";

import { useState, type CSSProperties } from "react";
import CardStack from "@/components/ui/card-stack";
import Stack from "@/components/ui/stack";
import { guilds } from "./data";
import { type DirectoryGuild } from "./level2Data";
import { Icon, navigate } from "./App";
import { actions } from "./actions";

const tint = (guild: DirectoryGuild) =>
  ({
    "--guild-accent": guild.accent,
    "--guild-soft": guild.soft,
  }) as CSSProperties;

function SwipeFace({ guild }: { guild: DirectoryGuild }) {
  return (
    <div className="swipe-guild-card" style={tint(guild)}>
      <div className="swipe-guild-art">
        <span>
          <Icon name={guild.icon} size={26} />
        </span>
        <small>{guild.category}</small>
      </div>
      <div className="swipe-guild-body">
        <h3>{guild.name}</h3>
        <p>{guild.description}</p>
        <div className="swipe-guild-meta">
          <span>
            <Icon name="users" size={14} />
            {guild.members} members
          </span>
          <span>
            <Icon name="calendar" size={14} />
            {guild.activities} activities
          </span>
        </div>
        <strong className="swipe-guild-highlight">{guild.highlight}</strong>
      </div>
    </div>
  );
}

/** Discover: swipe right to join a Guild, left to skip (21st.dev Card Stack). */
export function GuildSwipeDeck({
  candidates,
  onMessage,
}: {
  candidates: DirectoryGuild[];
  onMessage: (message: string) => void;
}) {
  // Freeze the deck when it first shows, so joining a Guild doesn't pull it out from under the stack.
  const [deck] = useState(candidates);
  if (!deck.length) return null;
  return (
    <section className="guild-swipe-section">
      <div className="guild-swipe-copy">
        <small>QUICK MATCH</small>
        <h2>Swipe to find your Guild</h2>
        <p>
          Drag a card right to join, left to skip. You can also use the buttons
          or the arrow keys, and Undo takes back your last choice.
        </p>
      </div>
      <CardStack
        items={deck}
        getKey={(guild) => guild.id}
        getLabel={(guild) => guild.name}
        labels={{ left: "Skip", right: "Join" }}
        outcomes={{ left: "skipped", right: "joined" }}
        label="Guilds to explore"
        renderCard={(guild) => <SwipeFace guild={guild} />}
        onDecide={(guild, decision) => {
          if (decision === "right")
            onMessage(actions.joinGuild(guild.id, "Discover").message);
        }}
        onUndo={(guild, decision) => {
          if (decision === "right")
            onMessage(actions.leaveGuild(guild.id).message);
        }}
        renderEmpty={(reset) => (
          <>
            <p className="swipe-empty-title">You’ve seen every Guild</p>
            <div className="swipe-empty-actions">
              <button type="button" onClick={reset}>
                <Icon name="history" size={15} />
                Start over
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => navigate("/guilds")}
              >
                Go to My Guilds
              </button>
            </div>
          </>
        )}
      />
    </section>
  );
}

/** My Guilds: a swipeable deck of the Guilds you belong to (React Bits Stack). */
/**
 * Joined Guilds as a deck to flip through. `home` is the Home page version: the section
 * header already says "My Guilds", so the text beside the deck describes the top card.
 */
export function GuildStackDeck({
  joined,
  variant = "page",
}: {
  joined: DirectoryGuild[];
  variant?: "page" | "home";
}) {
  const [top, setTop] = useState(0);
  const current = joined[top] ?? joined[0];
  if (!current) return null;
  const position = joined.indexOf(current) + 1;
  return (
    <section
      className={`guild-stack-section ${variant === "home" ? "is-home" : ""}`}
    >
      {variant === "home" ? (
        <div className="guild-stack-copy" aria-live="polite">
          <small>
            {position} OF {joined.length} · {current.category.toUpperCase()}
          </small>
          <h2>{current.name}</h2>
          <p>{current.description}</p>
          <span className="guild-stack-hint">
            <Icon name="arrow" size={13} /> Drag the card to see your next Guild
          </span>
          <button
            type="button"
            onClick={() => navigate(`/guilds/${current.id}`)}
          >
            Open Guild <Icon name="arrow" size={15} />
          </button>
        </div>
      ) : (
        <div className="guild-stack-copy">
          <small>YOUR GUILDS</small>
          <h2>Flip through your Guilds</h2>
          <p>
            Drag or flick the top card to send it to the back. With the deck
            focused, the arrow keys and Enter do the same.
          </p>
          <button
            type="button"
            onClick={() => navigate(`/guilds/${current.id}`)}
          >
            Open {current.name} <Icon name="arrow" size={15} />
          </button>
        </div>
      )}
      <div className="guild-stack-stage">
        <Stack
          layout="pile"
          spread={0.45}
          depth={0.5}
          radius={22}
          shadow={false}
          tilt={18}
          onChange={setTop}
          cards={joined.map((guild) => {
            const base = guilds.find((item) => item.id === guild.id);
            return (
              <div
                className="stack-guild-card"
                key={guild.id}
                style={tint(guild)}
              >
                <span className="stack-guild-icon">
                  <Icon name={guild.icon} size={24} />
                </span>
                <small>{base?.level || "Explorer"}</small>
                <h3>{guild.name}</h3>
                <p>{guild.highlight}</p>
                <div className="stack-guild-progress">
                  <div>
                    <span>{base?.xp || 0} XP</span>
                    <span>{base?.progress || 8}%</span>
                  </div>
                  <i>
                    <b style={{ width: `${base?.progress || 8}%` }} />
                  </i>
                </div>
              </div>
            );
          })}
        />
      </div>
    </section>
  );
}
