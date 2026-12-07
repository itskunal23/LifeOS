import "server-only";
import { isListedCity } from "@/content/cities";
import { isCountryCode } from "@/content/countries";
import { identitySchema } from "@/content/identity";
import type { CharacterIdentity } from "@/game-engine/types";

/**
 * Authoritative identity validation. Beyond the shared shape check it verifies every country
 * code against ISO 3166, and that a "dataset" hometown really is in the dataset.
 */
export function checkIdentity(input: unknown): { ok: true; identity: CharacterIdentity } | { ok: false; error: string } {
  const parsed = identitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your background details." };
  const v = parsed.data;
  if (v.nationality && !isCountryCode(v.nationality)) return { ok: false, error: "Choose a nationality from the list." };
  if (v.hometown) {
    if (!isCountryCode(v.hometown.countryCode)) return { ok: false, error: "Choose your hometown's country from the list." };
    if (v.hometown.source === "dataset" && !isListedCity(v.hometown.city, v.hometown.countryCode)) return { ok: false, error: "Choose a hometown from the list, or add it as your own." };
  }
  return {
    ok: true,
    identity: {
      nationality: v.nationality,
      ethnicities: v.ethnicities,
      ethnicitySelfDescribed: v.ethnicities.includes("self_describe") ? v.ethnicitySelfDescribed : null,
      hometown: v.hometown ? { city: v.hometown.city, countryCode: v.hometown.countryCode, source: v.hometown.source } : null,
    },
  };
}
