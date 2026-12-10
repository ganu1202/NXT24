"use client";

import { usePathname } from "next/navigation";
import { Placeholder } from "./App";
import { GuildWorkspace } from "./GuildWorkspace";

export function GuildWorkspaceRoute() {
  return <GuildWorkspace path={usePathname()} />;
}

export function PlaceholderRoute() {
  return <Placeholder path={usePathname()} />;
}
