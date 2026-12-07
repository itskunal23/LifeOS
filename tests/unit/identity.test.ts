import { describe, expect, it } from "vitest";
import { CITIES, isListedCity, searchCities } from "@/content/cities";
import { countryList, isCountryCode } from "@/content/countries";
import { EMPTY_IDENTITY, flagEmoji, identitySchema, type IdentityInput } from "@/content/identity";
import { identityView } from "@/features/identity";
import { performAction } from "@/game-engine/actions";
import { createNewLife } from "@/game-engine/create";
import { identityOf, narrativeContextOf } from "@/game-engine/identity";
import { setNarrativeProvider, templateNarrative, lineFor } from "@/game-engine/narrative";
import { baseInput, clearEvents, newLife, testCtx } from "@/game-engine/__tests__/helpers";
import type { Character, GameState } from "@/game-engine/types";
import { checkIdentity } from "@/server/identity";
import { fromRow, toRow } from "@/server/rows";

const indianInMumbai: IdentityInput = {
  nationality: "IN",
  ethnicities: ["south_asian"],
  ethnicitySelfDescribed: null,
  hometown: { city: "Mumbai", countryCode: "IN", source: "dataset" },
};

describe("identity validation", () => {
  it("accepts a full identity, and an empty one", () => {
    expect(identitySchema.safeParse(indianInMumbai).success).toBe(true);
    expect(identitySchema.safeParse(EMPTY_IDENTITY).success).toBe(true);
  });

  it("keeps nationality and hometown independent", () => {
    const americanFromLondon = { ...EMPTY_IDENTITY, nationality: "US", hometown: { city: "London", countryCode: "GB", source: "dataset" as const } };
    expect(checkIdentity(americanFromLondon)).toMatchObject({ ok: true, identity: { nationality: "US", hometown: { city: "London", countryCode: "GB" } } });
  });

  it("allows several backgrounds for mixed heritage", () => {
    const r = checkIdentity({ ...EMPTY_IDENTITY, ethnicities: ["mixed", "black_african", "white_european"] });
    expect(r.ok && r.identity.ethnicities).toEqual(["mixed", "black_african", "white_european"]);
  });

  it("treats 'prefer not to say' as exclusive and rejects duplicates", () => {
    expect(identitySchema.safeParse({ ...EMPTY_IDENTITY, ethnicities: ["prefer_not_to_say", "east_asian"] }).success).toBe(false);
    expect(identitySchema.safeParse({ ...EMPTY_IDENTITY, ethnicities: ["east_asian", "east_asian"] }).success).toBe(false);
    expect(identitySchema.safeParse({ ...EMPTY_IDENTITY, ethnicities: ["prefer_not_to_say"] }).success).toBe(true);
  });

  it("stores self-description only when the player chose to self-describe", () => {
    expect(identitySchema.safeParse({ ...EMPTY_IDENTITY, ethnicities: ["self_describe"], ethnicitySelfDescribed: "" }).success).toBe(false);
    expect(identitySchema.safeParse({ ...EMPTY_IDENTITY, ethnicities: [], ethnicitySelfDescribed: "Anything" }).success).toBe(false);
    expect(checkIdentity({ ...EMPTY_IDENTITY, ethnicities: ["self_describe"], ethnicitySelfDescribed: "  Cornish and Gujarati " })).toMatchObject({ ok: true, identity: { ethnicitySelfDescribed: "Cornish and Gujarati" } });
  });

  it("rejects unknown ethnicity keys and unknown countries", () => {
    expect(identitySchema.safeParse({ ...EMPTY_IDENTITY, ethnicities: ["martian"] }).success).toBe(false);
    expect(checkIdentity({ ...EMPTY_IDENTITY, nationality: "ZZ" }).ok).toBe(false);
    expect(checkIdentity({ ...EMPTY_IDENTITY, nationality: "AQ" }).ok).toBe(false);
  });

  it("accepts custom hometowns but not fake dataset entries", () => {
    expect(checkIdentity({ ...EMPTY_IDENTITY, hometown: { city: "Tiruchirappalli", countryCode: "IN", source: "custom" } }).ok).toBe(true);
    expect(checkIdentity({ ...EMPTY_IDENTITY, hometown: { city: "Tiruchirappalli", countryCode: "IN", source: "dataset" } }).ok).toBe(false);
    expect(checkIdentity({ ...EMPTY_IDENTITY, hometown: { city: "<script>", countryCode: "IN", source: "custom" } }).ok).toBe(false);
    expect(checkIdentity({ ...EMPTY_IDENTITY, hometown: { city: "x".repeat(61), countryCode: "IN", source: "custom" } }).ok).toBe(false);
  });
});

describe("country and city data", () => {
  it("covers the world with readable names", () => {
    const list = countryList();
    expect(list.length).toBeGreaterThan(230);
    const byCode = Object.fromEntries(list.map((c) => [c.code, c.name]));
    for (const code of ["IN", "CN", "US", "GB", "CA", "JP", "KR", "BR", "MX", "NG", "DE", "FR", "AU", "PH", "PK", "BD"]) expect(byCode[code]).toBeTruthy();
    expect(byCode.KR).toBe("South Korea");
    expect(byCode.CD).toBe("DR Congo");
    expect(byCode.AQ).toBeUndefined();
    expect(flagEmoji("IN")).toBe("🇮🇳");
  });

  it("only lists cities in real countries, each once", () => {
    const seen = new Set<string>();
    for (const [city, cc] of CITIES) {
      expect(isCountryCode(cc), `${city} ${cc}`).toBe(true);
      expect(seen.has(`${city}|${cc}`), `${city} duplicated`).toBe(false);
      seen.add(`${city}|${cc}`);
    }
    expect(isListedCity("Mumbai", "IN")).toBe(true);
  });

  it("searches by name, old name, accents and country", () => {
    const names = Object.fromEntries(countryList().map((c) => [c.code, c.name]));
    expect(searchCities("mum", names)[0]).toEqual({ city: "Mumbai", countryCode: "IN" });
    expect(searchCities("bombay", names)[0]?.city).toBe("Mumbai");
    expect(searchCities("sao pa", names)[0]?.city).toBe("São Paulo");
    expect(searchCities("japan", names).every((m) => m.countryCode === "JP")).toBe(true);
    expect(searchCities("york", names).some((m) => m.city === "New York")).toBe(true);
  });
});

describe("identity in the game", () => {
  const withIdentity = (identity: IdentityInput | null) => createNewLife("save-1", "same-seed", { ...baseInput, identity }, testCtx());

  it("stores the player's choices and opens their story with their hometown", () => {
    const s = withIdentity(indianInMumbai);
    expect(s.character.identity).toEqual(indianInMumbai);
    const opening = s.story.find((e) => e.title.startsWith("Started at"))!;
    expect(opening.body).toContain("You grew up in Mumbai, India, and now you've moved to Larkhaven");
  });

  it("says nothing about origins when the player shared none", () => {
    const s = withIdentity(null);
    expect(s.character.identity).toBeNull();
    expect(s.story.find((e) => e.title.startsWith("Started at"))!.body).not.toContain("grew up");
  });

  it("never changes the simulation: same seed, different identity, same life", () => {
    const run = (identity: IdentityInput | null) => {
      const ctx = testCtx();
      let s: GameState = createNewLife("save-1", "same-seed", { ...baseInput, identity }, ctx);
      for (let i = 0; i < 3; i++) {
        s = clearEvents(s, ctx);
        const out = performAction(s, { type: "skip", span: "term", routine: "balanced" }, ctx);
        if (out.result.ok) s = out.state;
      }
      const { character, story, ...rest } = s;
      const { identity: _drop, ...charRest } = character;
      void _drop;
      return { charRest, rest, storyCount: story.length };
    };
    const a = run(null);
    const b = run(indianInMumbai);
    const c = run({ nationality: "NG", ethnicities: ["black_african", "mixed"], ethnicitySelfDescribed: null, hometown: { city: "Seoul", countryCode: "KR", source: "dataset" } });
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it("can be edited later without time passing, even after the free term", () => {
    const { state, ctx } = newLife();
    const late = { ...state, save: { ...state.save, day: 400 } };
    const out = performAction(late, { type: "identity", identity: indianInMumbai }, { ...ctx, access: { fullGame: false } });
    expect(out.result.ok).toBe(true);
    expect(out.state.character.identity).toEqual(indianInMumbai);
    expect(out.state.save.day).toBe(400);
    expect(out.state.save.hour).toBe(late.save.hour);
    expect(out.state.save.rngCounter).toBe(late.save.rngCounter);
  });

  it("reads saves made before identity existed", () => {
    const { state } = newLife();
    const legacy = { ...state.character } as Character;
    delete legacy.identity;
    expect(identityOf(legacy)).toEqual({ nationality: null, ethnicities: [], ethnicitySelfDescribed: null, hometown: null });
    expect(identityView(legacy)).toMatchObject({ nationality: null, hometown: null, culturalBackground: [] });
  });

  it("round-trips through the database row format", () => {
    const s = withIdentity(indianInMumbai);
    const row = toRow(s.character);
    expect(row.identity).toEqual(indianInMumbai);
    expect(fromRow<Character>(JSON.parse(JSON.stringify(row))).identity).toEqual(indianInMumbai);
    expect(fromRow<Character>({ ...row, identity: null }).identity).toBeNull();
  });
});

describe("profile and narrative", () => {
  it("shows only what the player shared", () => {
    const base = withChar(indianInMumbai);
    expect(identityView(base)).toMatchObject({ nationality: { code: "IN", name: "India", flag: "🇮🇳" }, hometown: "Mumbai, India", culturalBackground: ["South Asian"] });
    expect(identityView(withChar({ ...EMPTY_IDENTITY, ethnicities: ["prefer_not_to_say"] })).culturalBackground).toEqual([]);
    expect(identityView(withChar({ ...EMPTY_IDENTITY, ethnicities: ["mixed", "self_describe"], ethnicitySelfDescribed: "Afro-Peruvian" })).culturalBackground).toEqual(["Mixed / Multiracial", "Afro-Peruvian"]);
  });

  it("gives narrative providers hometown and nationality, never cultural background", () => {
    const ctx = narrativeContextOf(withChar(indianInMumbai));
    expect(ctx).toEqual({ firstName: "Robin", pronouns: "they", nationality: "India", hometown: "Mumbai, India" });
    expect(JSON.stringify(ctx)).not.toContain("south_asian");

    const { state } = newLife({ identity: indianInMumbai } as never);
    let received: unknown = null;
    setNarrativeProvider({ npcLine: (npc, cat, seed, vars, context) => ((received = context), templateNarrative.npcLine(npc, cat, seed, vars)) });
    try {
      lineFor(state, state.npcs[0]!, "chatGood");
    } finally {
      setNarrativeProvider(templateNarrative);
    }
    expect(received).toMatchObject({ hometown: "Mumbai, India", nationality: "India" });
  });
});

function withChar(identity: IdentityInput): Character {
  return { ...newLife().state.character, identity };
}
