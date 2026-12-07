import { describe, expect, it } from "vitest";
import { DIRECTION_EVENTS } from "@/content/direction-events";
import { DIRECTIONS, DIRECTION_BY_KEY, personalityTendencies } from "@/content/directions";
import { MAJOR_BY_KEY } from "@/content/academics";
import { INTEREST_BY_KEY } from "@/content/skills";
import { EVENT_BY_KEY } from "@/content/events";
import { validateNewLife } from "../create";
import { makeTx } from "../state";
import { act, newLife, testCtx, tryAct } from "./helpers";
import type { GameEvent, GameState } from "../types";

function ledgerConsistent(state: GameState) {
  for (const a of state.accounts) {
    const sum = state.transactions.filter((t) => t.accountId === a.id).reduce((s, t) => s + t.amountCents, 0);
    expect(sum, `${a.kind} ledger`).toBe(a.balanceCents);
  }
}

describe("career directions", () => {
  it("only point at majors and interests that exist", () => {
    for (const d of DIRECTIONS) {
      if (d.major) expect(MAJOR_BY_KEY[d.major], d.key).toBeDefined();
      for (const i of d.interests) expect(INTEREST_BY_KEY[i], `${d.key}:${i}`).toBeDefined();
      expect(d.interests.length).toBeLessThanOrEqual(3);
      // Directions without playable careers must say so.
      if (!d.playable) expect(d.note, d.key).toBeTruthy();
    }
  });

  it("fill in the major and interests a quick player skipped", () => {
    const { state } = newLife({ direction: "business", intendedMajor: null, interests: [] });
    expect(state.character.flags.careerDirection).toBe("business");
    expect(state.character.flags.intendedMajor).toBe("business");
    expect(state.interests.map((i) => i.interestKey)).toEqual(["startups", "finance"]);
    // First term is timetabled automatically: no course registration before playing.
    expect(state.enrollments.map((e) => e.courseKey)).toContain("bus110");
  });

  it("allow starting with no interests and no childhood answers", () => {
    expect(validateNewLife({ firstName: "A", lastName: "B", pronouns: "they", background: "supported", interests: [], tendencies: {}, intendedMajor: null, goals: [], direction: "undecided" })).toEqual([]);
    expect(validateNewLife({ firstName: "A", lastName: "B", pronouns: "they", background: "supported", interests: [], tendencies: {}, intendedMajor: null, goals: [], direction: "astronaut" })).toContain("Unknown career direction.");
  });

  it("can be changed later without passing time", () => {
    const { state, ctx } = newLife({ direction: "technology" });
    const before = { day: state.save.day, hour: state.save.hour };
    const { state: after } = act(state, { type: "direction", direction: "research" }, ctx);
    expect(after.character.flags.careerDirection).toBe("research");
    expect({ day: after.save.day, hour: after.save.hour }).toEqual(before);
    expect(tryAct(after, { type: "direction", direction: "research" }, ctx).result.ok).toBe(false);
    expect(tryAct(after, { type: "direction", direction: "nope" }, ctx).result.ok).toBe(false);
  });

  it("turn personality picks into bounded trait nudges", () => {
    expect(personalityTendencies(["social", "independent"])).toEqual({ extraversion: 1, resilience: 1 });
    expect(personalityTendencies([])).toEqual({});
    for (const v of Object.values(personalityTendencies(["ambitious", "curious", "creative", "balanced"]))) expect(Math.abs(v!)).toBeLessThanOrEqual(2);
  });
});

describe("direction scenarios", () => {
  it("are registered and never fire for lives without a direction", () => {
    const { state } = newLife();
    state.save.day = 40;
    state.save.hour = 8;
    for (const def of DIRECTION_EVENTS) {
      expect(EVENT_BY_KEY[def.key]).toBe(def);
      expect(def.when!(state), def.key).toBe(false);
      expect(def.choices.length).toBeGreaterThanOrEqual(2);
      expect(def.choices.length).toBeLessThanOrEqual(3);
    }
  });

  it("differ by direction", () => {
    const eligible = (direction: string) => {
      const { state } = newLife({ direction });
      state.save.day = 40;
      state.save.hour = 8;
      return DIRECTION_EVENTS.filter((d) => d.when!(state)).map((d) => d.key);
    };
    expect(eligible("technology")).toEqual(["dir_tech_side_project"]);
    expect(eligible("business")).toEqual(["dir_biz_first_client", "dir_biz_partnership"]);
    expect(eligible("research")).toEqual(["dir_research_lab"]);
    expect(eligible("undecided")).toEqual([]);
  });

  it("change the game state through every choice and keep the ledger consistent", () => {
    for (const def of DIRECTION_EVENTS) {
      const key = Object.entries(DIRECTION_BY_KEY).find(([k]) => {
        const { state } = newLife({ direction: k });
        state.save.day = 38;
        state.save.hour = 8;
        state.character.flags.tech_side_project_day = 1;
        state.character.flags.lab_volunteer_day = 1;
        state.character.flags.creative_commission_day = 1;
        return def.when!(state);
      })?.[0];
      expect(key, `${def.key} is reachable`).toBeDefined();
      for (const choice of def.choices) {
        const { state } = newLife({ direction: key! }, `seed-${def.key}-${choice.key}`);
        state.save.day = 38;
        state.save.hour = 8;
        const ev: GameEvent = { id: "ev-1", saveId: state.save.id, eventKey: def.key, day: 38, status: "pending", context: {}, choiceKey: null, resolvedDay: null, expiresDay: 41, outcome: null };
        state.events.push(ev);
        if (choice.unavailable?.(state, ev)) continue;
        const before = JSON.stringify({ skills: state.skills, accounts: state.accounts, c: state.character, rel: state.relationships });
        const out = tryAct(state, { type: "choose", eventId: "ev-1", choiceKey: choice.key }, testCtx("c"));
        expect(out.result.ok, `${def.key}/${choice.key}`).toBe(true);
        expect(out.result.ok && out.result.narrative.join(" ").length).toBeGreaterThan(20);
        const after = JSON.stringify({ skills: out.state.skills, accounts: out.state.accounts, c: out.state.character, rel: out.state.relationships });
        // Turning an opportunity down is a real choice that costs you the chance, so it may change nothing.
        if (choice.key !== def.defaultChoice) expect(after, `${def.key}/${choice.key} has a consequence`).not.toBe(before);
        ledgerConsistent(out.state);
      }
    }
  });

  it("are deterministic for a given seed", () => {
    const run = () => {
      const { state, ctx } = newLife({ direction: "research" }, "det-seed");
      state.save.day = 40;
      state.save.hour = 8;
      makeTx(state, ctx);
      state.events.push({ id: "ev-1", saveId: state.save.id, eventKey: "dir_research_lab", day: 40, status: "pending", context: {}, choiceKey: null, resolvedDay: null, expiresDay: 43, outcome: null });
      return tryAct(state, { type: "choose", eventId: "ev-1", choiceKey: "ask" }, testCtx("d")).state;
    };
    expect(JSON.stringify(run())).toBe(JSON.stringify(run()));
  });
});
