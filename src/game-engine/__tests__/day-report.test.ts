import { describe, expect, it } from "vitest";
import type { EngineContext, GameState } from "../types";
import { act, clearEvents, newLife } from "./helpers";

// The end of each night says how the day went, so every session ends on a recap rather than a blank.

/** A life one day in: past move-in day, with nothing waiting. */
function dayOne(): { s: GameState; ctx: EngineContext } {
  const { state, ctx } = newLife();
  const s = clearEvents(act(clearEvents(state, ctx), { type: "end_day" }, ctx).state, ctx);
  return { s, ctx };
}

describe("end of day report", () => {
  it("names the money spent and the best moment of the day", () => {
    const { s, ctx } = dayOne();
    s.transactions.push({ id: "t-coffee", saveId: s.save.id, accountId: s.accounts[0]!.id, day: s.save.day, amountCents: -12_00, category: "food", description: "Coffee and a muffin", balanceAfterCents: 0 });
    s.story.push({ id: "st-1", saveId: s.save.id, day: s.save.day, age: 18, category: "relationships", title: "Met someone who gets your jokes", body: "", significance: 2, npcId: null });
    const { result } = act(s, { type: "end_day" }, ctx);
    expect(result.headline).toBe("A day to remember");
    expect(result.narrative.find((n) => n.startsWith("You spent"))).toMatch(/^You spent \$\d/);
    expect(result.narrative).toContain("Best moment: Met someone who gets your jokes.");
  });

  it("stays a plain day when nothing stood out", () => {
    const { s, ctx } = dayOne();
    s.story = s.story.filter((e) => e.day !== s.save.day);
    const { result } = act(s, { type: "end_day" }, ctx);
    expect(result.headline).not.toBe("A day to remember");
    expect(result.headline).toMatch(/day/);
    expect(result.narrative.some((n) => n.startsWith("Best moment"))).toBe(false);
  });
});
