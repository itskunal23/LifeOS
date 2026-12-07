import { describe, expect, it } from "vitest";
import { careerView, connectView, exploreView, lifeView, todayView } from "@/features/views";
import { act, clearEvents, newLife } from "@/game-engine/__tests__/helpers";
import type { GameState } from "@/game-engine/types";

const history = (s: GameState) => ({
  transactions: s.transactions.map((t) => ({ id: t.id, day: t.day, amountCents: t.amountCents, description: t.description, category: t.category, accountKind: "checking" })),
  story: s.story.map((e) => ({ id: e.id, day: e.day, age: e.age, category: e.category, title: e.title, body: e.body, significance: e.significance })),
  snapshots: s.snapshots.map((x) => ({ day: x.day, data: x.data as unknown as Record<string, unknown> })),
});

function allViews(s: GameState) {
  const t = todayView(s);
  const e = exploreView(s, null);
  const c = careerView(s);
  const firstMet = connectView(s, null).people[0];
  const p = connectView(s, firstMet?.id ?? null);
  const l = lifeView(s, history(s));
  // Everything a server component hands to a client component must survive serialisation.
  expect(() => JSON.stringify({ t, e, c, p, l })).not.toThrow();
  return { t, e, c, p, l };
}

describe("view models", () => {
  it("render a brand-new life from real state", () => {
    const { state } = newLife();
    const { t, e, c, l } = allViews(state);
    expect(t.header.name).toBe("Robin Avery");
    expect(t.header.age).toBe(18);
    expect(t.decisions.length).toBeGreaterThan(0); // orientation evening
    expect(e.selected?.here).toBe(true);
    expect(c.education?.enrollments.length).toBeGreaterThanOrEqual(3);
    expect(l.money.netWorthCents).toBe(state.accounts.reduce((sum, a) => sum + a.balanceCents, 0));
    expect(l.timeline.length).toBeGreaterThan(0);
  });

  it("stay consistent two years into a life", () => {
    const life = newLife({}, "views-long");
    const ctx = life.ctx;
    let s = life.state;
    for (let i = 0; i < 60 && s.save.day < 2 * 364 + 10; i++) {
      s = clearEvents(s, ctx);
      s = act(s, { type: "skip", span: "term", routine: "balanced" }, ctx).state;
    }
    const { c, l, p } = allViews(s);
    expect(c.education?.transcript.length).toBeGreaterThan(8);
    expect(l.recaps.length).toBeGreaterThanOrEqual(2);
    expect(l.recaps[0]?.netWorthChange).not.toBeNull();
    expect(p.people.length).toBeGreaterThan(1);
  });
});
