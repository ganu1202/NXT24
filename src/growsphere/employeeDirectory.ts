import { initialsOf, registerLivePersona } from "./data";

/**
 * Live lookup against /api/employees -- the schema-shaped API backed by
 * data/tables.json, the real imported Postgres employees. Used by the
 * Settings page persona switcher and the first-visit random login so the
 * app always logs in as someone who actually exists in the backend,
 * instead of a name baked into the frontend.
 */
export type DirectoryEmployee = {
  id: string;
  name: string;
  firstName: string;
  role: string;
  initials: string;
  team: string | null;
};

function toDirectoryEmployee(row: Record<string, unknown>): DirectoryEmployee {
  const fullName = String(row.full_name ?? "Unknown");
  return {
    id: String(row.id),
    name: fullName,
    firstName: String(row.first_name ?? fullName.split(" ")[0]),
    role: String(row.job_title ?? "Team member"),
    initials: initialsOf(fullName),
    team: (row.team as string | null) ?? null,
  };
}

/** The full employee directory, fetched once per page load. */
export async function fetchAllEmployees(): Promise<DirectoryEmployee[]> {
  const res = await fetch("/api/employees?limit=100", { cache: "no-store" });
  if (!res.ok) throw new Error(`GET /api/employees failed (${res.status})`);
  const { data } = (await res.json()) as { data: Record<string, unknown>[] };
  return data.map(toDirectoryEmployee);
}

/** Registers a directory entry as a persona so personaById(id) resolves it everywhere. */
export function adoptAsPersona(person: DirectoryEmployee) {
  registerLivePersona({
    id: person.id,
    name: person.name,
    role: person.role,
    initials: person.initials,
  });
}
