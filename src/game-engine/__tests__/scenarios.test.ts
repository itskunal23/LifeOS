import { describe, expect, it } from "vitest";
import { EVENT_BY_KEY } from "@/content/events";
import { createEvent } from "../careers";
import { adjustRelationship, meet } from "../relationships";
import { makeTx, npcByKey } from "../state";
import { newLife, testCtx, tryAct } from "./helpers";
import { CHILDHOOD } from "@/content/childhood";
import { validateNewLife } from "../create";
import { cash, skillLevel } from "../state";
import type { GameState } from "../types";

const NEW_SCENARIOS = ["wrong_chat", "slide_error", "viral_post", "gull_chick", "leaked_exam", "last_ferry", "fire_alarm", "essay_prize", "brother_told", "jess_returns"];

/** A mid-first-term student who has friends, so every new scenario can fire. */
function midTerm(): GameState {
  const { state } = newLife();
  state.save.day = 45;
  state.save.hour = 10;
  // Flags the childhood flashback would have set.
  state.character.flags.blamedBrother = true;
  state.character.flags.jess = "promised";
  const tx = makeTx(state, testCtx("setup"));
  for (const k of ["theo", "maren"]) {
    const n = npcByKey(state, k)!;
    meet(tx, n, "fenwick_hall");
    adjustRelationship(tx, n, { closeness: 30 }, "test setup");
  }
  return state;
}

function ledgerConsistent(state: GameState) {
  for (const a of state.accounts) {
    const sum = state.transactions.filter((t) => t.accountId === a.id).reduce((s, t) => s + t.amountCents, 0);
    expect(sum, `${a.kind} ledger`).toBe(a.balanceCents);
  }
}

describe("new scenarios", () => {
  for (const key of NEW_SCENARIOS) {
    const def = EVENT_BY_KEY[key]!;

    it(`${key} is registered and can fire during the first term`, () => {
      expect(def).toBeDefined();
      const state = midTerm();
      const days = Array.from({ length: 90 }, (_, i) => 20 + i);
      expect(days.some((d) => ((state.save.day = d), def.when?.(state) ?? true))).toBe(true);
    });

    for (const choice of def.choices) {
      it(`${key}: "${choice.label}" resolves cleanly`, () => {
        // Try several seeds so both sides of every chance roll get exercised.
        for (const seed of ["a", "b", "c", "d"]) {
          const state = midTerm();
          state.save.seed = seed;
          const ctx = testCtx(seed);
          const tx = makeTx(state, ctx);
          const context = def.build?.(tx) ?? {};
          expect(context, "build returned null").not.toBeNull();
          createEvent(tx, key, context!, def.expiresIn ?? null);
          const ev = state.events.at(-1)!;
          expect(def.title(state, ev).length).toBeGreaterThan(0);
          expect(def.body(state, ev)).not.toMatch(/undefined|—/);
          if (choice.unavailable?.(state, ev)) continue;
          const out = tryAct(state, { type: "choose", eventId: ev.id, choiceKey: choice.key }, ctx);
          expect(out.result.ok, out.result.ok ? "" : out.result.reasons.join("; ")).toBe(true);
          const resolved = out.state.events.find((e) => e.id === ev.id)!;
          expect(resolved.status).not.toBe("pending");
          expect(resolved.outcome ?? "").not.toMatch(/undefined|—/);
          ledgerConsistent(out.state);
        }
      });
    }
  }
});

describe("childhood flashback", () => {
  const answers = { age7: "fix", age13: "blame", age16: "job", summer: "almost" } as const;

  it("shapes traits, skills, money, flags and the first pages of the story", () => {
    const plain = newLife().state;
    const lived = newLife({ childhood: answers }).state;
    expect(lived.character.traits.openness).toBeGreaterThan(plain.character.traits.openness);
    expect(lived.character.traits.agreeableness).toBeLessThan(plain.character.traits.agreeableness);
    expect(skillLevel(lived, "creativity")).toBeGreaterThan(skillLevel(plain, "creativity"));
    expect(cash(lived) - cash(plain)).toBe(300_00);
    expect(lived.character.flags.blamedBrother).toBe(true);
    expect(lived.character.flags.jess).toBe("unsaid");
    const early = lived.story.filter((e) => e.day < 0).sort((a, b) => a.day - b.day);
    expect(early.map((e) => e.title)).toEqual(CHILDHOOD.map((m) => m.title));
    expect(early.map((e) => e.age)).toEqual([7, 13, 16, early[3]!.age]);
    expect(early[3]!.age).toBeGreaterThanOrEqual(17);
  });

  it("rejects answers that don't exist", () => {
    expect(validateNewLife({ ...newLife().state.character, firstName: "A", lastName: "B", pronouns: "they", background: "first_gen", interests: ["technology"], tendencies: {}, intendedMajor: null, goals: [], childhood: { age7: "arson" } })).toContain("Unknown childhood answer.");
  });
});

describe("today screen progress", () => {
  it("shows term progress counting down to finals, and none over the break", async () => {
    const { termProgress } = await import("@/features/views");
    const { state } = newLife();
    state.save.day = 10;
    const early = termProgress(state)!;
    expect(early.next).toBe("Finals start in 88 days");
    state.save.day = 97;
    expect(termProgress(state)!.next).toBe("Finals start tomorrow");
    expect(termProgress(state)!.value).toBeGreaterThan(early.value);
    state.save.day = 115;
    expect(termProgress(state)).toBeNull();
  });

  it("lists the goals chosen at the start with their progress", async () => {
    const { activeGoals } = await import("@/features/views");
    const goals = activeGoals(newLife({ goals: ["close_friend"] }).state);
    expect(goals.map((g) => g.key)).toEqual(["close_friend"]);
    expect(goals[0]!.progress.value).toBeGreaterThanOrEqual(0);
  });
});
