import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { type ProductKey } from "@/content/products";
import type { Access } from "@/game-engine/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { RepoError } from "./repository";

async function owned(client: SupabaseClient, userId: string): Promise<Set<string>> {
  const res = await client.from("entitlements").select("product_key").eq("user_id", userId).is("revoked_at", null);
  if (res.error) throw new RepoError(`entitlements: ${res.error.message}`, "db");
  return new Set((res.data ?? []).map((r) => r.product_key as string));
}

/** What the signed-in user owns, read through RLS. Cached per request. */
export const getAccess = cache(async (userId: string): Promise<Access> => {
  const products = await owned(await createClient(), userId);
  return { fullGame: products.has("full_game") };
});

/**
 * Grants a product. Server-only (service role). A payment webhook calls this after verifying
 * the provider's signature, passing the checkout id as `externalRef` so replays are no-ops.
 */
export async function grantEntitlement(userId: string, product: ProductKey, source: "purchase" | "dev_grant" | "gift" | "admin", externalRef?: string): Promise<void> {
  const res = await createAdminClient()
    .from("entitlements")
    .upsert({ user_id: userId, product_key: product, source, external_ref: externalRef ?? null, revoked_at: null }, { onConflict: "user_id,product_key" });
  if (res.error) throw new RepoError(`grant: ${res.error.message}`, "db");
}

/**
 * Payments aren't connected yet. Outside production, the unlock button grants the full game
 * directly so the whole flow can be played and tested. In production it is never available.
 */
export function devUnlockEnabled(): boolean {
  return process.env.NODE_ENV !== "production";
}

/** Shown on the unlock page when set (e.g. "$9.99"). Unset means the price isn't decided. */
export function fullGamePriceLabel(): string | null {
  const v = process.env.FULL_GAME_PRICE_LABEL?.trim();
  return v ? v.slice(0, 24) : null;
}
