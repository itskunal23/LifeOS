import type { CollectionKey, GameState } from "@/game-engine/types";
import { COLLECTIONS } from "@/game-engine/types";

// Maps engine collections to tables. `log` is written separately (action_log) by the commit.
export const TABLE: Record<CollectionKey, string | null> = {
  skills: "character_skills",
  interests: "character_interests",
  npcs: "npc_characters",
  relationships: "relationships",
  memories: "npc_memories",
  relationshipChanges: "relationship_history",
  education: "education_records",
  enrollments: "course_enrollments",
  careers: "career_records",
  applications: "job_applications",
  accounts: "financial_accounts",
  transactions: "financial_transactions",
  events: "game_events",
  goals: "player_goals",
  achievements: "character_achievements",
  story: "story_entries",
  posts: "social_posts",
  reactions: "social_reactions",
  messages: "messages",
  clubs: "club_memberships",
  snapshots: "simulation_snapshots",
  log: null,
};

const toSnake = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const SKIP = new Set(["created_at", "updated_at"]);

export function toRow(obj: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) out[toSnake(k)] = v;
  return out;
}

export function fromRow<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) if (!SKIP.has(k)) out[toCamel(k)] = v;
  return out as T;
}

/** Rows that are new or changed since load, grouped by table. */
export function diffState(state: GameState, baseline: Map<string, string>): Record<string, Record<string, unknown>[]> {
  const changes: Record<string, Record<string, unknown>[]> = {};
  const push = (table: string, row: Record<string, unknown>) => (changes[table] ??= []).push(row);
  const charRow = toRow(state.character);
  if (baseline.get(`character:${state.character.id}`) !== JSON.stringify(charRow)) push("player_characters", charRow);
  for (const c of COLLECTIONS) {
    const table = TABLE[c];
    if (!table) continue;
    for (const row of state[c] as { id: string }[]) {
      const json = toRow(row);
      if (baseline.get(`${c}:${row.id}`) !== JSON.stringify(json)) push(table, json);
    }
  }
  return changes;
}

