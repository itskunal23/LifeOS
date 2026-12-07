import { describe, expect, it } from "vitest";
import { FREE_DAY_LIMIT, FREE_LIMIT_REASON } from "@/game-engine/access";
import { performAction } from "@/game-engine/actions";
import { validateNewLife } from "@/game-engine/create";
import { baseInput, clearEvents, newLife } from "@/game-engine/__tests__/helpers";
import type { EngineContext, GameState } from "@/game-engine/types";

function playUntilStuck(s: GameState, ctx: EngineContext, maxSkips = 40) {
  for (let i = 0; i < maxSkips; i++) {
    s = clearEvents(s, ctx);
    const out = performAction(s, { type: "skip", span: "term", routine: "balanced" }, ctx);
    if (!out.result.ok) return { state: s, reasons: out.result.reasons };
    s = out.state;
  }
  return { state: s, reasons: [] as string[] };
}

describe("free first term", () => {
  it("lets a free player live the whole first term, then stops the day grades come out", () => {
    const life = newLife({}, "free-year");
    const ctx: EngineContext = { ...life.ctx, access: { fullGame: false } };
    const { state, reasons } = playUntilStuck(life.state, ctx);

    expect(state.save.day).toBe(FREE_DAY_LIMIT);
    expect(reasons).toContain(FREE_LIMIT_REASON);
    // The term was really lived: it's graded, so the player sees their first results.
    expect(state.education[0]?.termsCompleted).toBe(1);
    expect(state.enrollments.filter((e) => e.termIndex === 0).every((e) => e.letter !== null)).toBe(true);

    // Time can't move, but harmless actions still work.
    expect(performAction(state, { type: "end_day" }, ctx).result.ok).toBe(false);
    expect(performAction(state, { type: "activity", key: "nap" }, ctx).result.ok).toBe(false);
    const someone = state.npcs[0]!;
    expect(performAction(state, { type: "read_messages", npcId: someone.id }, ctx).result.ok).toBe(true);
  });

  it("never skips past the free limit, even from late in the term", () => {
    const life = newLife({}, "free-skip");
    const ctx: EngineContext = { ...life.ctx, access: { fullGame: false } };
    const s = { ...life.state, save: { ...life.state.save, day: FREE_DAY_LIMIT - 10 } };
    const out = performAction(clearEvents(s, ctx), { type: "skip", span: "term", routine: "rest" }, ctx);
    expect(out.result.ok).toBe(true);
    expect(out.state.save.day).toBe(FREE_DAY_LIMIT);
  });

  it("carries on into the break once the full game is unlocked", () => {
    const life = newLife({}, "free-year");
    const free: EngineContext = { ...life.ctx, access: { fullGame: false } };
    const { state } = playUntilStuck(life.state, free);
    const full: EngineContext = { ...life.ctx, access: { fullGame: true } };
    const out = performAction(clearEvents(state, full), { type: "end_day" }, full);
    expect(out.result.ok).toBe(true);
    expect(out.state.save.day).toBe(FREE_DAY_LIMIT + 1);
  });
});

describe("full-game backgrounds", () => {
  it("are refused without the full game and accepted with it", () => {
    const input = { ...baseInput, background: "from_abroad" };
    expect(validateNewLife(input, { fullGame: false })).toContain("That background is part of the full game.");
    expect(validateNewLife(input, { fullGame: true })).toEqual([]);
    expect(validateNewLife({ ...baseInput, background: "first_gen" }, { fullGame: false })).toEqual([]);
  });
});
