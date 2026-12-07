import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Character, GameState, SaveMeta } from "@/game-engine/types";
import { COLLECTIONS } from "@/game-engine/types";

export { TABLE, toRow, fromRow, diffState } from "./rows";
import { diffState, fromRow, toRow } from "./rows";

export interface LoadedGame {
  state: GameState;
  /** JSON of every row as loaded, for diffing. */
  baseline: Map<string, string>;
}

class RepoError extends Error {
  constructor(
    message: string,
    public code: "not_found" | "db" | "conflict",
  ) {
    super(message);
  }
}
export { RepoError };

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new RepoError(`${what}: ${res.error.message}`, "db");
  return res.data as T;
}

/**
 * Loads the engine state for a save. `client` should be the user's RLS-scoped client, so a
 * save that isn't theirs simply isn't found. Append-only history (ledger, relationship
 * history, snapshots) isn't needed by the engine and is read separately by views.
 */
export async function loadGame(client: SupabaseClient, saveId: string): Promise<LoadedGame> {
  // One round trip: the save row loads alongside everything else (RLS hides other people's
  // rows, so a save that isn't yours comes back empty), and reactions ride along with posts.
  const all = (table: string) => client.from(table).select("*").eq("save_id", saveId);
  const [saveRes, character, skills, interests, npcs, relationships, education, enrollments, careers, applications, accounts, events, goals, achievements, clubs, memories, story, posts, messages] =
    await Promise.all([
      client.from("game_saves").select("id, seed, rng_counter, version, day, hour, status").eq("id", saveId).maybeSingle(),
      client.from("player_characters").select("*").eq("save_id", saveId).maybeSingle(),
      all("character_skills"),
      all("character_interests"),
      all("npc_characters"),
      all("relationships"),
      all("education_records"),
      all("course_enrollments").order("term_index"),
      all("career_records").order("start_day"),
      all("job_applications").order("applied_day"),
      all("financial_accounts"),
      all("game_events").order("day").limit(2000),
      all("player_goals"),
      all("character_achievements"),
      all("club_memberships"),
      all("npc_memories").order("day", { ascending: false }).limit(200),
      all("story_entries").gte("significance", 2).order("day", { ascending: false }).limit(100),
      client.from("social_posts").select("*, social_reactions(*)").eq("save_id", saveId).order("day", { ascending: false }).limit(40),
      all("messages").order("day", { ascending: false }).order("hour", { ascending: false }).limit(120),
    ]);

  const saveRow = check(saveRes, "load save");
  if (!saveRow) throw new RepoError("Save not found", "not_found");
  const charRow = check(character, "load character");
  if (!charRow) throw new RepoError("Character missing", "not_found");
  // Split the embedded reactions back out, so post rows match the table (diffing relies on it).
  const reactions: Record<string, unknown>[] = [];
  const postRows = ((check(posts, "load posts") as Record<string, unknown>[]) ?? []).map(({ social_reactions, ...post }) => {
    if (Array.isArray(social_reactions)) reactions.push(...(social_reactions as Record<string, unknown>[]));
    return post;
  });

  const rows = <T,>(res: { data: unknown; error: { message: string } | null }, what: string) =>
    ((check(res as { data: Record<string, unknown>[] | null; error: { message: string } | null }, what) ?? []) as Record<string, unknown>[]).map((r) => fromRow<T>(r));

  const r = saveRow as Record<string, unknown>;
  const save: SaveMeta = {
    id: r.id as string,
    seed: r.seed as string,
    rngCounter: r.rng_counter as number,
    version: r.version as number,
    day: r.day as number,
    hour: r.hour as number,
    status: r.status as SaveMeta["status"],
  };

  const state: GameState = {
    save,
    character: fromRow<Character>(charRow as Record<string, unknown>),
    skills: rows(skills, "skills"),
    interests: rows(interests, "interests"),
    npcs: rows(npcs, "npcs"),
    relationships: rows(relationships, "relationships"),
    memories: rows<GameState["memories"][number]>(memories, "memories").reverse(),
    relationshipChanges: [],
    education: rows(education, "education"),
    enrollments: rows(enrollments, "enrollments"),
    careers: rows(careers, "careers"),
    applications: rows(applications, "applications"),
    accounts: rows(accounts, "accounts"),
    transactions: [],
    events: rows(events, "events"),
    goals: rows(goals, "goals"),
    achievements: rows(achievements, "achievements"),
    story: rows<GameState["story"][number]>(story, "story").reverse(),
    posts: postRows.map((p) => fromRow<GameState["posts"][number]>(p)).reverse(),
    reactions: ((reactions ?? []) as Record<string, unknown>[]).map((x) => fromRow(x)),
    messages: rows<GameState["messages"][number]>(messages, "messages").reverse(),
    clubs: rows(clubs, "clubs"),
    snapshots: [],
    log: [],
  };

  const baseline = new Map<string, string>();
  baseline.set(`character:${state.character.id}`, JSON.stringify(toRow(state.character)));
  for (const c of COLLECTIONS) {
    for (const row of state[c] as { id: string }[]) baseline.set(`${c}:${row.id}`, JSON.stringify(toRow(row)));
  }
  return { state, baseline };
}

export type CommitResult = { status: "ok"; version: number } | { status: "duplicate"; result: unknown } | { status: "conflict"; version: number };

export async function commitGame(
  admin: SupabaseClient,
  args: {
    userId: string;
    state: GameState;
    expectedVersion: number;
    idempotencyKey: string;
    changes: Record<string, Record<string, unknown>[]>;
    log: { actionType: string; summary: string; result: unknown } | null;
  },
): Promise<CommitResult> {
  const { state } = args;
  const res = await admin.rpc("commit_game_state", {
    p_save_id: state.save.id,
    p_user_id: args.userId,
    p_expected_version: args.expectedVersion,
    p_idempotency_key: args.idempotencyKey,
    p_save: { day: state.save.day, hour: state.save.hour, rng_counter: state.save.rngCounter, status: state.save.status },
    p_changes: args.changes,
    p_log: args.log ? { day: state.save.day, hour: state.save.hour, action_type: args.log.actionType, summary: args.log.summary, result: args.log.result } : null,
  });
  if (res.error) throw new RepoError(`commit: ${res.error.message}`, "db");
  return res.data as CommitResult;
}

/** Creates the save row and writes the whole initial state in one commit. */
export async function createSave(admin: SupabaseClient, userId: string, slotName: string, state: GameState): Promise<void> {
  const insert = await admin.from("game_saves").insert({
    id: state.save.id,
    user_id: userId,
    slot_name: slotName,
    seed: state.save.seed,
    rng_counter: 0,
    version: 0,
    day: state.save.day,
    hour: state.save.hour,
  });
  if (insert.error) throw new RepoError(`create save: ${insert.error.message}`, "db");
  try {
    const changes = diffState(state, new Map());
    const out = await commitGame(admin, { userId, state, expectedVersion: 0, idempotencyKey: `create:${state.save.id}`, changes, log: { actionType: "create", summary: "Started a new life", result: {} } });
    if (out.status !== "ok") throw new RepoError(`create save commit: ${out.status}`, "db");
  } catch (err) {
    await admin.from("game_saves").delete().eq("id", state.save.id);
    throw err;
  }
}

export interface HistoryData {
  transactions: { id: string; day: number; amountCents: number; description: string; category: string; accountKind: string }[];
  story: { id: string; day: number; age: number; category: string; title: string; body: string; significance: number }[];
  snapshots: { day: number; data: Record<string, unknown> }[];
}

/** Append-only history for My Life: the ledger, the full story and yearly snapshots. */
export async function loadHistory(client: SupabaseClient, saveId: string, accountKinds: Map<string, string>): Promise<HistoryData> {
  const [tx, story, snaps] = await Promise.all([
    client.from("financial_transactions").select("id, day, amount_cents, description, category, account_id").eq("save_id", saveId).order("day", { ascending: false }).order("created_at", { ascending: false }).limit(150),
    client.from("story_entries").select("id, day, age, category, title, body, significance").eq("save_id", saveId).order("day", { ascending: true }).limit(1000),
    client.from("simulation_snapshots").select("day, data").eq("save_id", saveId).order("day"),
  ]);
  const txRows = (check(tx, "load ledger") ?? []) as Record<string, unknown>[];
  return {
    transactions: txRows.map((r) => ({
      id: r.id as string,
      day: r.day as number,
      amountCents: Number(r.amount_cents),
      description: r.description as string,
      category: r.category as string,
      accountKind: accountKinds.get(r.account_id as string) ?? "checking",
    })),
    story: ((check(story, "load story") ?? []) as Record<string, unknown>[]).map((r) => fromRow(r)),
    snapshots: ((check(snaps, "load snapshots") ?? []) as { day: number; data: Record<string, unknown> }[]),
  };
}

export interface FeedRow {
  day: number;
  hour: number;
  actionType: string;
  summary: string;
  changes: { kind: string; label: string; delta?: number; tone: "positive" | "negative" | "neutral" }[];
}

/**
 * The life feed: your latest actions, newest first (the view keeps the last week). Pulls only the headline
 * and the change list out of each stored result (not the narrative) to keep reads small.
 */
export async function loadFeed(client: SupabaseClient, saveId: string): Promise<FeedRow[]> {
  const res = await client
    .from("action_log")
    .select("day, hour, action_type, summary, changes:result->result->changes")
    .eq("save_id", saveId)
    .order("created_at", { ascending: false })
    .limit(80);
  const rows = (check(res, "load feed") ?? []) as { day: number; hour: number; action_type: string; summary: string; changes: unknown }[];
  return rows.map((r) => ({ day: r.day, hour: Number(r.hour), actionType: r.action_type, summary: r.summary, changes: Array.isArray(r.changes) ? (r.changes as FeedRow["changes"]) : [] }));
}

export async function findLoggedResult(client: SupabaseClient, saveId: string, key: string): Promise<unknown | null> {
  const res = await client.from("action_log").select("result").eq("save_id", saveId).eq("idempotency_key", key).maybeSingle();
  if (res.error) throw new RepoError(`log lookup: ${res.error.message}`, "db");
  return (res.data as { result: unknown } | null)?.result ?? null;
}
