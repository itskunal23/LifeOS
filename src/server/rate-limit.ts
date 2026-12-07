import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/logging/logger";

// Fixed-window limits shared across every server instance, kept in Postgres (see
// migration 20261209000000_rate_limits.sql). Keys are hashed before they leave the
// process. If the database can't be reached we fall back to a per-instance limiter
// rather than locking players out.

const windows = new Map<string, { start: number; count: number }>();

export function localRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const w = windows.get(key);
  if (!w || now - w.start > windowMs) {
    windows.set(key, { start: now, count: 1 });
    if (windows.size > 10_000) windows.clear();
    return true;
  }
  w.count += 1;
  return w.count <= limit;
}

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  // A cheap local check first: a flood from one instance never reaches the database.
  if (!localRateLimit(key, limit, windowMs)) return false;
  try {
    const hashed = createHash("sha256").update(key).digest("base64url");
    const { data, error } = await createAdminClient().rpc("rate_limit_hit", { p_key: hashed, p_limit: limit, p_window_ms: windowMs });
    if (error) throw error;
    return data === true;
  } catch (err) {
    log.warn("rate_limit_fallback", { reason: err instanceof Error ? err.message : "unknown" });
    return true; // the local check above already passed
  }
}
