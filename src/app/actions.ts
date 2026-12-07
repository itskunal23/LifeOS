"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { validateNewLife } from "@/game-engine/create";
import { captureException, log } from "@/lib/logging/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { deleteSave, requireUser, runAction, startNewLife, UserFacingError, type ActionResponse } from "@/server/game-service";
import { devUnlockEnabled, getAccess, grantEntitlement } from "@/server/entitlements";
import { checkIdentity } from "@/server/identity";
import { rateLimit } from "@/server/rate-limit";
import { track } from "@/lib/analytics";
import { actionInputSchema, credentialsSchema, newLifeSchema } from "@/server/schemas";

export type FormState = { error: string | null; fieldErrors?: Record<string, string[] | undefined> };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

// ── Gameplay ─────────────────────────────────────────────────────────────────

/** The only way the browser changes a game: it sends intent, the server decides. */
export async function act(saveId: string, action: unknown, idempotencyKey: string): Promise<ActionResponse> {
  if (!uuid.test(saveId) || !uuid.test(idempotencyKey)) return { ok: false, reasons: ["Invalid request."] };
  const parsed = actionInputSchema.safeParse(action);
  if (!parsed.success) return { ok: false, reasons: ["That action isn't valid."] };
  try {
    const res = await runAction(saveId, parsed.data, idempotencyKey);
    if (res.ok) revalidatePath(`/play/${saveId}`, "layout");
    return res;
  } catch (err) {
    captureException(err, { saveId, action: parsed.data.type });
    return { ok: false, reasons: ["Something went wrong. Nothing was changed. Please try again."] };
  }
}

export async function createLife(input: unknown): Promise<{ error: string } | never> {
  const parsed = newLifeSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your answers." };
  const engineErrors = validateNewLife(parsed.data);
  if (engineErrors.length) return { error: engineErrors[0]! };
  const identity = checkIdentity(parsed.data.identity);
  if (!identity.ok) return { error: identity.error };
  let saveId: string;
  try {
    saveId = await startNewLife({ ...parsed.data, identity: identity.identity });
  } catch (err) {
    if (err instanceof UserFacingError) return { error: err.message };
    captureException(err, { op: "create_life" });
    return { error: "We couldn't start your life just now. Please try again." };
  }
  redirect(`/play/${saveId}`);
}

/** Edits a character's nationality, cultural background or hometown. Story only, no time passes. */
export async function updateIdentity(saveId: string, input: unknown, idempotencyKey: string): Promise<ActionResponse> {
  if (!uuid.test(saveId) || !uuid.test(idempotencyKey)) return { ok: false, reasons: ["Invalid request."] };
  const checked = checkIdentity(input);
  if (!checked.ok) return { ok: false, reasons: [checked.error] };
  try {
    const res = await runAction(saveId, { type: "identity", identity: checked.identity }, idempotencyKey);
    if (res.ok) revalidatePath(`/play/${saveId}`, "layout");
    return res;
  } catch (err) {
    captureException(err, { saveId, action: "identity" });
    return { ok: false, reasons: ["Something went wrong. Nothing was changed. Please try again."] };
  }
}

export async function removeSave(saveId: string): Promise<{ error: string } | { ok: true }> {
  if (!uuid.test(saveId)) return { error: "Invalid save." };
  try {
    await deleteSave(saveId);
    revalidatePath("/play");
    return { ok: true };
  } catch (err) {
    if (err instanceof UserFacingError) return { error: err.message };
    captureException(err, { op: "delete_save" });
    return { error: "Couldn't delete that save." };
  }
}

// ── Auth ─────────────────────────────────────────────────────────────────────

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/play") && !n.startsWith("//") ? n : "/play";
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit(`signin:${await clientIp()}`, 10, 60_000))) return { error: "Too many attempts. Wait a minute and try again." };
  const parsed = credentialsSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: null, fieldErrors: parsed.error.flatten().fieldErrors };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "That email and password don't match an account." };
  redirect(safeNext(form.get("next")));
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit(`signup:${await clientIp()}`, 5, 60_000))) return { error: "Too many attempts. Wait a minute and try again." };
  const parsed = credentialsSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: null, fieldErrors: parsed.error.flatten().fieldErrors };
  const supabase = await createClient();
  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.signUp({ ...parsed.data, options: { emailRedirectTo: `${origin}/auth/callback` } });
  if (error) {
    log.warn("signup_failed", { reason: error.code ?? "unknown" });
    return { error: error.code === "weak_password" ? "Choose a stronger password." : "We couldn't create that account. If you already have one, sign in instead." };
  }
  if (!data.session) return { error: null, fieldErrors: { _confirm: ["Check your inbox to confirm your email, then sign in."] } };
  redirect("/play/new");
}

/** Lets a visitor play without an email: an anonymous Supabase user owns their saves until they add one. */
export async function startAsGuest() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect("/play/new");
  if (!(await rateLimit(`guest:${await clientIp()}`, 5, 60_000))) redirect("/?error=busy");
  const { error } = await supabase.auth.signInAnonymously();
  if (error) {
    log.warn("guest_signin_failed", { reason: error.code ?? "unknown" });
    redirect("/?error=guest");
  }
  redirect("/play/new");
}

/** Turns a guest into a saved account. Their user id, and so every save, stays the same. */
export async function saveProgress(_: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit(`save:${await clientIp()}`, 5, 60_000))) return { error: "Too many attempts. Wait a minute and try again." };
  const { user, supabase } = await requireUser();
  if (!user.is_anonymous) redirect("/play");
  const parsed = credentialsSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: null, fieldErrors: parsed.error.flatten().fieldErrors };
  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.updateUser({ email: parsed.data.email, data: { password_set: false } }, { emailRedirectTo: `${origin}/auth/callback?next=/settings` });
  if (error) {
    log.warn("save_progress_failed", { reason: error.code ?? "unknown" });
    return { error: error.code === "email_exists" ? "That email already has an account. Use a different one." : "We couldn't save your progress just now. Please try again." };
  }
  // With email confirmation off the address applies at once and we can set the password now.
  // Otherwise it waits for the link, and Settings asks for a password afterwards.
  if (data.user?.email !== parsed.data.email) {
    return { error: null, fieldErrors: { _confirm: [`We sent a link to ${parsed.data.email}. Open it to finish saving, then set a password in Settings.`] } };
  }
  const pw = await supabase.auth.updateUser({ password: parsed.data.password, data: { password_set: true } });
  if (pw.error) return { error: pw.error.code === "weak_password" ? "Choose a stronger password." : "Your email is saved, but the password wasn't. Set one in Settings." };
  const next = form.get("next");
  redirect(typeof next === "string" && UNLOCK_NEXT.test(next) ? `${next}${next.includes("?") ? "&" : "?"}saved=1` : "/play?saved=1");
}

/** Where "save your progress" may send a guest afterwards: back to the unlock page. */
const UNLOCK_NEXT = /^\/unlock(\?from=\/play\/[0-9a-f-]{36})?$/i;

export async function setPassword(_: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const parsed = credentialsSchema.shape.password.safeParse(form.get("password"));
  if (!parsed.success) return { error: null, fieldErrors: { password: [parsed.error.issues[0]?.message ?? "Check your password."] } };
  const { error } = await supabase.auth.updateUser({ password: parsed.data, data: { password_set: true } });
  if (error) return { error: error.code === "weak_password" ? "Choose a stronger password." : "We couldn't set your password. Please try again." };
  redirect("/settings?saved=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  if (form.get("confirm") !== "DELETE") return { error: "Type DELETE to confirm." };
  const { user, supabase } = await requireUser();
  const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
  if (error) {
    captureException(error, { op: "delete_account" });
    return { error: "We couldn't delete your account. Please try again." };
  }
  log.info("account_deleted", { userId: user.id });
  await supabase.auth.signOut();
  redirect("/");
}

// ── Full game ────────────────────────────────────────────────────────────────

/**
 * Unlocks the full game. Payments aren't connected yet, so this only works outside
 * production; there a checkout session will be created instead and the grant will come
 * from the payment provider's webhook. Guests must save their progress first, so a
 * purchase is never tied to a browser that can be cleared.
 */
export async function unlockFullGame(_: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireUser();
  if (user.is_anonymous) return { error: "Save your progress first, so the full game belongs to your account." };
  if (!(await rateLimit(`unlock:${user.id}`, 5, 60_000))) return { error: "Too many attempts. Wait a minute and try again." };
  track(user.id, "unlock_requested");
  if ((await getAccess(user.id)).fullGame) redirect(returnTo(form.get("return")));
  if (!devUnlockEnabled()) return { error: "Purchases aren't open yet. Your first year stays saved and free to play." };
  try {
    await grantEntitlement(user.id, "full_game", "dev_grant");
  } catch (err) {
    captureException(err, { op: "unlock" });
    return { error: "We couldn't unlock the full game. Nothing was charged. Please try again." };
  }
  track(user.id, "full_game_unlocked", { source: "dev_grant" });
  log.info("full_game_unlocked", { userId: user.id, source: "dev_grant" });
  revalidatePath("/", "layout");
  redirect(returnTo(form.get("return")));
}

function returnTo(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return /^\/play\/[0-9a-f-]{36}$/i.test(s) ? `${s}?unlocked=1` : "/play?unlocked=1";
}
