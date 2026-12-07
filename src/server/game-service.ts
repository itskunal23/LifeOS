import "server-only";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { cache } from "react";
import { performAction, type ActionInput, type ActionResult } from "@/game-engine/actions";
import { createNewLife, validateNewLife, type NewLifeInput } from "@/game-engine/create";
import { SAVE_SLOTS } from "@/content/products";
import { FREE_DAY_LIMIT } from "@/game-engine/access";
import type { EngineContext, GameState } from "@/game-engine/types";
import { track } from "@/lib/analytics";
import { captureException, log } from "@/lib/logging/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { commitGame, createSave, diffState, findLoggedResult, loadGame, loadFeed, loadHistory, RepoError } from "./repository";
import { getAccess } from "./entitlements";
import { rateLimit } from "./rate-limit";

/** How many lives the signed-in user may keep, given what they own. */
export async function saveSlots(): Promise<{ max: number; fullGame: boolean }> {
  const { user } = await requireUser();
  const access = await getAccess(user.id);
  return { max: access.fullGame ? SAVE_SLOTS.full : SAVE_SLOTS.free, fullGame: access.fullGame };
}

const engineCtx = (): EngineContext => ({ newId: () => randomUUID() });

/** The signed-in user, verified with the auth server. Redirects to sign-in if absent. */
export const requireUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/signin");
  return { user: data.user, supabase };
});

export interface SaveSummary {
  id: string;
  slotName: string;
  day: number;
  status: string;
  lastPlayedAt: string;
  firstName: string;
  lastName: string;
}

export async function listSaves(): Promise<SaveSummary[]> {
  const { supabase } = await requireUser();
  const res = await supabase
    .from("game_saves")
    .select("id, slot_name, day, status, last_played_at, player_characters(first_name, last_name)")
    .order("last_played_at", { ascending: false });
  if (res.error) throw new RepoError(res.error.message, "db");
  return (res.data ?? []).map((r) => {
    const pc = (Array.isArray(r.player_characters) ? r.player_characters[0] : r.player_characters) as { first_name: string; last_name: string } | null;
    return { id: r.id, slotName: r.slot_name, day: r.day, status: r.status, lastPlayedAt: r.last_played_at, firstName: pc?.first_name ?? "", lastName: pc?.last_name ?? "" };
  });
}

/** Loads a save the current user owns, or 404s. Cached per request. */
export const getGame = cache(async (saveId: string): Promise<GameState> => {
  const { supabase } = await requireUser();
  try {
    return (await loadGame(supabase, saveId)).state;
  } catch (err) {
    if (err instanceof RepoError && err.code === "not_found") {
      const { notFound } = await import("next/navigation");
      notFound();
    }
    throw err;
  }
});

/** Ledger, full story and snapshots for My Life — read through RLS like everything else. */
export async function getHistory(state: GameState) {
  const { supabase } = await requireUser();
  return loadHistory(supabase, state.save.id, new Map(state.accounts.map((a) => [a.id, a.kind])));
}

/** The last week of actions for the dashboard's life feed. */
export async function getFeed(saveId: string) {
  const { supabase } = await requireUser();
  return loadFeed(supabase, saveId);
}

export async function startNewLife(input: NewLifeInput): Promise<string> {
  const { user, supabase } = await requireUser();
  const slots = await saveSlots();
  const invalid = validateNewLife(input, { fullGame: slots.fullGame });
  if (invalid.length) throw new UserFacingError(invalid[0]!);
  const count = await supabase.from("game_saves").select("id", { count: "exact", head: true });
  if ((count.count ?? 0) >= slots.max)
    throw new UserFacingError(slots.fullGame ? `You can keep up to ${slots.max} lives. Delete one to start another.` : `The free game keeps up to ${slots.max} lives. Delete one, or unlock the full game for ${SAVE_SLOTS.full}.`);
  const saveId = randomUUID();
  const state = createNewLife(saveId, randomUUID(), input, engineCtx());
  await createSave(createAdminClient(), user.id, `${input.firstName} ${input.lastName}`, state);
  track(user.id, "onboarding_completed", { background: input.background });
  log.info("save_created", { saveId, userId: user.id });
  return saveId;
}

export async function deleteSave(saveId: string): Promise<void> {
  const { user, supabase } = await requireUser();
  // Ownership check through RLS before using the service role.
  const owned = await supabase.from("game_saves").select("id").eq("id", saveId).maybeSingle();
  if (!owned.data) throw new UserFacingError("Save not found.");
  const del = await createAdminClient().from("game_saves").delete().eq("id", saveId).eq("user_id", user.id);
  if (del.error) throw new RepoError(del.error.message, "db");
  log.info("save_deleted", { saveId, userId: user.id });
}

export class UserFacingError extends Error {}

export type ActionResponse = { ok: true; result: ActionResult } | { ok: false; reasons: string[] };

/**
 * Runs one player action authoritatively: verify user → load their save (RLS) → simulate →
 * commit atomically (versioned, idempotent). The browser only ever sends intent.
 */
export async function runAction(saveId: string, action: ActionInput, idempotencyKey: string): Promise<ActionResponse> {
  const { user, supabase } = await requireUser();
  // These don't depend on each other, so they share one round trip. Nothing is written
  // until the checks pass, so running the load early changes no behavior.
  const load = () => loadGame(supabase, saveId).then((v) => ({ ok: true as const, v }), (err: unknown) => ({ ok: false as const, err }));
  const [allowed, previous, firstLoad, access] = await Promise.all([
    rateLimit(`act:${user.id}`, 40, 10_000),
    findLoggedResult(supabase, saveId, idempotencyKey),
    load(),
    getAccess(user.id),
  ]);
  if (!allowed) return { ok: false, reasons: ["You're going a little fast. Try again in a moment."] };
  if (previous) return previous as ActionResponse;

  const admin = createAdminClient();
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = attempt === 0 ? firstLoad : await load();
    if (!res.ok) {
      if (res.err instanceof RepoError && res.err.code === "not_found") return { ok: false, reasons: ["Save not found."] };
      throw res.err;
    }
    const loaded = res.v;
    const before = loaded.state;
    const outcome = performAction(before, action, { ...engineCtx(), access });
    if (!outcome.result.ok) return { ok: false, reasons: outcome.result.reasons };

    const response: ActionResponse = { ok: true, result: outcome.result };
    try {
      const commit = await commitGame(admin, {
        userId: user.id,
        state: outcome.state,
        expectedVersion: before.save.version,
        idempotencyKey,
        changes: diffState(outcome.state, loaded.baseline),
        log: { actionType: action.type, summary: outcome.result.headline.slice(0, 200), result: response },
      });
      if (commit.status === "duplicate") return commit.result as ActionResponse;
      if (commit.status === "conflict") {
        log.warn("commit_conflict", { saveId, attempt });
        continue; // someone else (another tab) moved the save forward: re-simulate on fresh state
      }
    } catch (err) {
      captureException(err, { saveId, action: action.type });
      return { ok: false, reasons: ["Something went wrong saving your game. Nothing was changed. Please try again."] };
    }
    trackMilestones(user.id, before, outcome.state, action);
    if (!access.fullGame && before.save.day < FREE_DAY_LIMIT && outcome.state.save.day >= FREE_DAY_LIMIT) track(user.id, "free_tier_completed");
    return response;
  }
  return { ok: false, reasons: ["Your game was updated in another tab. Refresh and try again."] };
}

function trackMilestones(userId: string, before: GameState, after: GameState, action: ActionInput) {
  if (action.type === "activity" && before.save.day === 0) track(userId, "first_activity_completed");
  if (action.type === "choose" && before.events.filter((e) => e.status !== "pending").length === 0) track(userId, "first_meaningful_decision");
  if (before.save.day < 7 && after.save.day >= 7) track(userId, "first_week_completed");
  const termsBefore = before.education[0]?.termsCompleted ?? 0;
  if (termsBefore === 0 && (after.education[0]?.termsCompleted ?? 0) >= 1) track(userId, "first_term_completed");
  if (!before.relationships.some((r) => r.status === "friend") && after.relationships.some((r) => r.status === "friend")) track(userId, "first_relationship");
  if (action.type === "apply" && !before.applications.length) track(userId, "first_internship_application");
  const ftBefore = before.careers.filter((c) => c.kind === "full_time" && c.status === "active").length;
  const ftAfter = after.careers.filter((c) => c.kind === "full_time" && c.status === "active").length;
  if (ftAfter > ftBefore) track(userId, "first_career_transition");
}
