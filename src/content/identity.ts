import { z } from "zod";

// Who a character is, in the player's own words: nationality, an optional cultural
// background, and a real-world hometown. These are identity and story only. No rule in the
// engine reads them, and nothing is ever inferred from one of them (or from a name).

export const ETHNICITIES = [
  { key: "south_asian", label: "South Asian" },
  { key: "east_asian", label: "East Asian" },
  { key: "southeast_asian", label: "Southeast Asian" },
  { key: "white_european", label: "White / European descent" },
  { key: "hispanic_latino", label: "Hispanic / Latino" },
  { key: "black_african", label: "Black / African descent" },
  { key: "middle_eastern_north_african", label: "Middle Eastern / North African" },
  { key: "indigenous", label: "Indigenous" },
  { key: "pacific_islander", label: "Pacific Islander" },
  { key: "mixed", label: "Mixed / Multiracial" },
  { key: "self_describe", label: "Prefer to self-describe" },
  { key: "prefer_not_to_say", label: "Prefer not to say" },
] as const;

export type EthnicityKey = (typeof ETHNICITIES)[number]["key"];
const ETHNICITY_KEYS = ETHNICITIES.map((e) => e.key) as [EthnicityKey, ...EthnicityKey[]];
export const ETHNICITY_LABEL = Object.fromEntries(ETHNICITIES.map((e) => [e.key, e.label])) as Record<EthnicityKey, string>;

const countryCode = z.string().regex(/^[A-Z]{2}$/, "Choose a country");
const placeName = z
  .string()
  .trim()
  .min(1, "Enter a city")
  .max(60, "Keep it under 60 characters")
  .regex(/^[\p{L}\p{M}][\p{L}\p{M}\p{N}'’.,()\- ]*$/u, "Letters, spaces and basic punctuation only");

export const hometownSchema = z.object({
  city: placeName,
  countryCode,
  source: z.enum(["dataset", "custom"]),
});

/**
 * Every field is optional. "Prefer not to say" stands alone; free text is kept only when the
 * player chose "Prefer to self-describe" and typed something.
 */
export const identitySchema = z
  .object({
    nationality: countryCode.nullable(),
    ethnicities: z.array(z.enum(ETHNICITY_KEYS)).max(ETHNICITIES.length),
    ethnicitySelfDescribed: z.string().trim().max(40, "Keep it under 40 characters").nullable(),
    hometown: hometownSchema.nullable(),
  })
  .superRefine((v, ctx) => {
    if (new Set(v.ethnicities).size !== v.ethnicities.length) ctx.addIssue({ code: "custom", path: ["ethnicities"], message: "Each option can only be chosen once." });
    if (v.ethnicities.includes("prefer_not_to_say") && v.ethnicities.length > 1)
      ctx.addIssue({ code: "custom", path: ["ethnicities"], message: "“Prefer not to say” can't be combined with other options." });
    const describing = v.ethnicities.includes("self_describe");
    if (describing && !v.ethnicitySelfDescribed) ctx.addIssue({ code: "custom", path: ["ethnicitySelfDescribed"], message: "Describe your background, or untick that option." });
    if (!describing && v.ethnicitySelfDescribed) ctx.addIssue({ code: "custom", path: ["ethnicitySelfDescribed"], message: "Self-description is only kept when you choose to self-describe." });
  });

export type IdentityInput = z.infer<typeof identitySchema>;

export const EMPTY_IDENTITY: IdentityInput = { nationality: null, ethnicities: [], ethnicitySelfDescribed: null, hometown: null };

// Common English names. CLDR (via Intl) is right for nearly every country; these read
// more naturally in a sentence like "You grew up in Kinshasa, DR Congo".
const NAME_OVERRIDES: Record<string, string> = {
  CD: "DR Congo",
  CG: "Republic of the Congo",
  HK: "Hong Kong",
  MO: "Macao",
  MM: "Myanmar",
  PS: "Palestine",
  FM: "Micronesia",
  VA: "Vatican City",
};

let displayNames: Intl.DisplayNames | null = null;

export function countryName(code: string): string {
  if (NAME_OVERRIDES[code]) return NAME_OVERRIDES[code];
  displayNames ??= new Intl.DisplayNames(["en"], { type: "region", fallback: "code" });
  return displayNames.of(code) ?? code;
}

/** Regional-indicator emoji. Some platforms (notably Windows) show the two letters instead. */
export function flagEmoji(code: string): string {
  return /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "";
}

export function hometownLabel(h: { city: string; countryCode: string } | null | undefined): string | null {
  return h ? `${h.city}, ${countryName(h.countryCode)}` : null;
}
