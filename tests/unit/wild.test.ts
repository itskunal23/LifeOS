import { describe, expect, it } from "vitest";
import { POSITION_BY_KEY, TRACK_BY_KEY } from "@/content/careers";
import { DIRECTIONS } from "@/content/directions";
import { FORTUNE_BY_KEY } from "@/content/fortunes";
import { EVENT_BY_KEY } from "@/content/events";
import { WILD_EVENTS } from "@/content/wild-events";
import { ORG_BY_KEY } from "@/content/world";
import { cliffhangers, lifeTitle, termEndView } from "@/features/views";
import { performAction } from "@/game-engine/actions";
import { doWork } from "@/game-engine/careers";
import { momentsFound } from "@/game-engine/events";
import { gainSkill } from "@/game-engine/skills";
import { meet } from "@/game-engine/relationships";
import { makeTx, relationshipFor } from "@/game-engine/state";
import type { CareerRecord, GameEvent, GameState } from "@/game-engine/types";
import { newLife, testCtx } from "@/game-engine/__tests__/helpers";

function ledgerConsistent(state: GameState) {
  for (const a of state.accounts) {
    const sum = state.transactions.filter((t) => t.accountId === a.id).reduce((s, t) => s + t.amountCents, 0);
    expect(sum, `${a.kind} ledger`).toBe(a.balanceCents);
  }
}

/** A mid-term weekday evening with everyone met, so every wild event's conditions can hold. */
function setting(seed: string) {
  const { state, ctx } = newLife({}, seed);
  state.save.day = 40;
  state.save.hour = 12;
  for (const r of state.relationships) {
    r.metDay = 1;
    r.closeness = 40;
  }
  return { state, ctx };
}

describe("wild moments", () => {
  it("are registered, tagged with a rarity, and always have a way to pass", () => {
    for (const def of WILD_EVENTS) {
      expect(EVENT_BY_KEY[def.key]).toBe(def);
      // Follow-ups fire on their own conditions; everything else is a random draw.
      expect(["random", "condition"]).toContain(def.trigger);
      expect(def.rarity, def.key).toBeDefined();
      expect(def.choices.some((c) => c.key === "pass"), def.key).toBe(true);
      expect(def.defaultChoice).toBe("pass");
      // Legendary moments stop a skip so they're never lived off-screen.
      if (def.rarity === "legendary") expect(def.importance).toBe("major");
    }
  });

  it("resolve every choice, across many seeds, without breaking the ledger", () => {
    for (const def of WILD_EVENTS) {
      for (const choice of def.choices) {
        // Several seeds so jackpot and bust branches both get exercised.
        for (let i = 0; i < 12; i++) {
          const { state } = setting(`wild-${def.key}-${choice.key}-${i}`);
          const npc = state.npcs.find((n) => n.npcKey === "theo")!;
          const ev: GameEvent = { id: "ev-1", saveId: state.save.id, eventKey: def.key, day: 40, status: "pending", context: { npcId: npc.id }, choiceKey: null, resolvedDay: null, expiresDay: 43, outcome: null };
          state.events.push(ev);
          if (choice.unavailable?.(state, ev)) continue;
          const out = performAction(state, { type: "choose", eventId: "ev-1", choiceKey: choice.key }, testCtx("c"));
          expect(out.result.ok, `${def.key}/${choice.key}`).toBe(true);
          expect(out.result.ok && out.result.narrative.join(" ").length).toBeGreaterThan(20);
          ledgerConsistent(out.state);
        }
      }
    }
  });

  it("come back weeks later as follow-ups, but only if the first moment happened", () => {
    const { state } = setting("followups");
    const follow = (key: string) => EVENT_BY_KEY[key]!.when!(state);
    expect(follow("wild_compiler_owner")).toBe(false);
    state.character.flags.fosteredDog = 10;
    expect(follow("wild_compiler_owner")).toBe(true);
    state.character.flags.scouted = 35;
    expect(follow("wild_scout_gig")).toBe(false);
    state.character.flags.scouted = 20;
    expect(follow("wild_scout_gig")).toBe(true);
  });

  it("are collected by rarity in Moments found", () => {
    const { state } = setting("moments");
    const empty = momentsFound(state);
    expect(empty.found).toHaveLength(0);
    expect(empty.total.legendary).toBeGreaterThanOrEqual(3);
    expect(empty.total.rare).toBeGreaterThanOrEqual(5);
    // Direction scenarios can't all happen in one life, so they aren't part of the set.
    for (const key of ["wild_meteor", "wild_scratchcard", "wild_meteor"]) {
      state.events.push({ id: `e-${state.events.length}`, saveId: state.save.id, eventKey: key, day: 30, status: "resolved", context: { npcId: state.npcs[0]!.id }, choiceKey: "pass", resolvedDay: 30, expiresDay: null, outcome: "" });
    }
    const m = momentsFound(state);
    expect(m.found.map((f) => f.key).sort()).toEqual(["wild_meteor", "wild_scratchcard"]);
    expect(m.count).toEqual({ common: 1, rare: 0, legendary: 1 });
  });
});

describe("lucky breaks", () => {
  it("happen now and then during ordinary activities, and keep the books straight", () => {
    let lucky = 0;
    for (let i = 0; i < 120; i++) {
      const { state } = setting(`lucky-${i}`);
      state.character.locationKey = state.character.homeKey;
      const out = performAction(state, { type: "activity", key: "nap" }, testCtx("l"));
      expect(out.result.ok).toBe(true);
      if (out.result.ok && out.result.changes.some((c) => c.label === "Lucky break" || c.label === "Bad luck")) lucky++;
      ledgerConsistent(out.state);
    }
    // 7% per activity: across 120 tries, some but not most.
    expect(lucky).toBeGreaterThan(0);
    expect(lucky).toBeLessThan(30);
  });
});

describe("creative careers", () => {
  it("are fully defined", () => {
    for (const key of ["tidewater_freelance", "tidewater_design_intern", "kestrel_narrative_intern", "tidewater_junior_designer", "kestrel_narrative_designer"]) {
      const pos = POSITION_BY_KEY[key]!;
      expect(pos, key).toBeDefined();
      expect(TRACK_BY_KEY[pos.trackKey]?.mechanic).toBe("portfolio");
      expect(ORG_BY_KEY[pos.orgKey], key).toBeDefined();
    }
  });

  it("let a first-term student freelance: paid per commission, building a portfolio", () => {
    const { state, ctx } = setting("freelance");
    const tx = makeTx(state, ctx);
    gainSkill(tx, "creativity", 400);
    const c: CareerRecord = { id: "car-1", saveId: state.save.id, positionKey: "tidewater_freelance", orgKey: "tidewater", trackKey: "freelance", kind: "part_time", level: 0, title: "Freelance Illustrator", status: "active", startDay: 30, endDay: null, payCents: 21_00, performance: 50, metrics: {}, managerNpcId: null, lastReviewDay: 30, reviewHistory: [] };
    state.careers.push(c);
    const cashBefore = state.accounts.find((a) => a.kind === "checking")!.balanceCents;
    const focus = TRACK_BY_KEY.freelance!.focuses[0]!;
    for (let i = 0; i < 30; i++) doWork(tx, c, focus, false);
    expect(state.accounts.find((a) => a.kind === "checking")!.balanceCents).toBeGreaterThan(cashBefore);
    expect(c.metrics.portfolio).toBeGreaterThan(25);
    expect(state.story.some((e) => e.title.startsWith("Your first piece"))).toBe(true);
    ledgerConsistent(state);
  });
});

describe("the end of the free term", () => {
  it("gives every life a title, open threads and something to share", () => {
    const { state, ctx } = setting("term-end");
    const tx = makeTx(state, ctx);
    for (const key of ["theo", "maren", "jonah", "kofi"]) {
      const n = state.npcs.find((x) => x.npcKey === key)!;
      meet(tx, n, "quad");
      relationshipFor(state, n.id)!.closeness = 40;
    }
    const v = termEndView(state);
    expect(v.title.name).toMatch(/^The /);
    expect(v.cliffhangers.length).toBeGreaterThanOrEqual(1);
    expect(v.cliffhangers.length).toBeLessThanOrEqual(3);
    expect(v.shareText).toContain(state.character.firstName);
    // Four real friends and nothing rarer to show for the term.
    expect(lifeTitle(state).name).toBe("The Social Butterfly");
    const jonah = state.npcs.find((n) => n.npcKey === "jonah")!;
    relationshipFor(state, jonah.id)!.metDay = null;
    expect(cliffhangers(state).some((c) => c.includes("Jonah"))).toBe(false);
  });
});

describe("momentum and level-ups", () => {
  it("builds a combo through the day, pays out at 3, and resets overnight", () => {
    const { state } = setting("combo");
    state.character.locationKey = "quad";
    let s = state;
    const labels: string[] = [];
    for (let i = 0; i < 3; i++) {
      const out = performAction(s, { type: "activity", key: "lawn" }, testCtx(`k${i}`));
      expect(out.result.ok).toBe(true);
      if (out.result.ok) labels.push(...out.result.changes.map((c) => c.label));
      s = out.state;
    }
    expect(labels).toContain("Combo x2");
    expect(labels).toContain("Combo x3: in the zone");
    const next = performAction(s, { type: "end_day" }, testCtx("n")).state;
    next.character.locationKey = "quad";
    const out = performAction(next, { type: "activity", key: "lawn" }, testCtx("m"));
    expect(out.result.ok && out.result.changes.some((c) => c.label.startsWith("Combo"))).toBe(false);
  });

  it("celebrates every tenth skill level", () => {
    const { state, ctx } = setting("level");
    const tx = makeTx(state, ctx);
    gainSkill(tx, "fitness", 2000);
    expect(tx.changes.some((c) => c.label.startsWith("Level up: Fitness"))).toBe(true);
  });
});

describe("new-life twists", () => {
  it("give every life a seeded twist, recorded in its story unless it's an ordinary start", () => {
    const keys = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const { state } = newLife({}, `fortune-${i}`);
      const key = String(state.character.flags.fortune);
      expect(FORTUNE_BY_KEY[key], key).toBeDefined();
      expect(state.story.some((e) => e.title === FORTUNE_BY_KEY[key]!.title)).toBe(key !== "ordinary");
      ledgerConsistent(state);
      keys.add(key);
    }
    // Different seeds, different starts.
    expect(keys.size).toBeGreaterThanOrEqual(4);
    expect(newLife({}, "same").state.character.flags.fortune).toBe(newLife({}, "same").state.character.flags.fortune);
  });
});

describe("every career direction", () => {
  it("has a student job and a graduate role you can actually hold", () => {
    for (const d of DIRECTIONS) {
      if (d.key === "undecided") continue;
      expect(d.playable, d.key).toBe(true);
      const positions = Object.values(POSITION_BY_KEY).filter((p) => d.tracks.includes(p.trackKey));
      expect(positions.some((p) => p.kind === "part_time" || p.kind === "internship"), `${d.key} student job`).toBe(true);
      expect(positions.some((p) => p.kind === "full_time"), `${d.key} graduate role`).toBe(true);
      for (const p of positions) expect(ORG_BY_KEY[p.orgKey], p.key).toBeDefined();
    }
  });

  it("tells each field's own story as you work", () => {
    for (const trackKey of ["care_shift", "teach_shift", "law_clinic"]) {
      const { state, ctx } = setting(`track-${trackKey}`);
      const tx = makeTx(state, ctx);
      for (const k of ["communication", "writing", "analysis", "leadership", "fitness"] as const) gainSkill(tx, k, 400);
      const track = TRACK_BY_KEY[trackKey]!;
      const c: CareerRecord = { id: "car-1", saveId: state.save.id, positionKey: "x", orgKey: "st_aurelia", trackKey, kind: "part_time", level: 0, title: "x", status: "active", startDay: 30, endDay: null, payCents: 18_00, performance: 50, metrics: {}, managerNpcId: null, lastReviewDay: 30, reviewHistory: [] };
      state.careers.push(c);
      for (let i = 0; i < 40; i++) doWork(tx, c, track.focuses[0]!, false);
      expect(state.story.some((e) => e.title === track.milestones!.first.title), trackKey).toBe(true);
      expect(state.character.flags[`credit_${track.family}`]).toBe(true);
      ledgerConsistent(state);
    }
  });
});
