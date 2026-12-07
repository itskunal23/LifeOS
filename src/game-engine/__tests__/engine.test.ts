import { describe, expect, it } from "vitest";
import { POSITION_BY_KEY } from "@/content/careers";
import { performAction } from "../actions";
import { applicationBlocked } from "../careers";
import { createNewLife, validateNewLife } from "../create";
import { registrationTerm, recommendedCourses } from "../education";
import { canAfford, payBill, spend } from "../finance";
import { peopleAt, simulateNpcWeek } from "../npcs";
import { cash, gpa, makeTx, playerAge, relationshipFor, skillLevel, currentEducation, availableCredit, xpForLevel } from "../state";
import { ageOn, termAt, termEndDay, weekday, SPRING_START, INTERNSHIP_START } from "../time";
import { act, baseInput, clearEvents, newLife, testCtx, tryAct } from "./helpers";
import { LEGACY_UNIVERSITY, universityOf, universityOffers } from "@/content/universities";
import type { GameState } from "../types";

function ledgerConsistent(state: GameState) {
  // Every account balance must equal the sum of its recorded transactions.
  for (const a of state.accounts) {
    const sum = state.transactions.filter((t) => t.accountId === a.id).reduce((s, t) => s + t.amountCents, 0);
    expect(sum, `${a.kind} ledger`).toBe(a.balanceCents);
  }
}

describe("character creation", () => {
  it("starts an 18-year-old first-year at their chosen university with a coherent world", () => {
    const { state } = newLife();
    expect(playerAge(state)).toBe(18);
    expect(state.save.day).toBe(0);
    expect(currentEducation(state)?.status).toBe("enrolled");
    expect(state.enrollments.filter((e) => e.status === "active")).toHaveLength(4);
    expect(state.npcs.length).toBeGreaterThanOrEqual(10);
    const theo = state.npcs.find((n) => n.npcKey === "theo")!;
    expect(relationshipFor(state, theo.id)?.roles).toContain("roommate");
    expect(state.story[0]?.title).toBe(`Started at ${universityOf(state).name}`);
    expect(state.events.some((e) => e.eventKey === "orientation" && e.status === "pending")).toBe(true);
    // Tuition is charged to the student loan, never silently.
    expect(state.accounts.find((a) => a.kind === "student_loan")!.balanceCents).toBeLessThan(0);
    ledgerConsistent(state);
  });

  it("is deterministic for a given seed", () => {
    const a = createNewLife("s", "same", baseInput, testCtx());
    const b = createNewLife("s", "same", baseInput, testCtx());
    expect(a).toEqual(b);
  });

  it("rejects invalid input", () => {
    expect(validateNewLife({ ...baseInput, firstName: "" })).not.toHaveLength(0);
    // Interests are optional now (a career direction can supply them), but capped at three.
    expect(validateNewLife({ ...baseInput, interests: ["technology", "games", "music", "science"] })).not.toHaveLength(0);
    expect(validateNewLife({ ...baseInput, interests: ["knitting"] })).not.toHaveLength(0);
    expect(validateNewLife({ ...baseInput, background: "royalty" })).not.toHaveLength(0);
    expect(validateNewLife({ ...baseInput, tendencies: { openness: 9 } })).not.toHaveLength(0);
    expect(validateNewLife(baseInput)).toEqual([]);
  });
});

describe("time", () => {
  it("maps days onto the academic calendar", () => {
    expect(weekday(0)).toBe(0);
    expect(termAt(0)).toMatchObject({ season: "fall", termIndex: 0, week: 0, phase: "classes" });
    expect(termAt(100).phase).toBe("finals");
    expect(termAt(110).season).toBe("winter_break");
    expect(termAt(SPRING_START)).toMatchObject({ season: "spring", termIndex: 1 });
    expect(termAt(INTERNSHIP_START).season).toBe("summer");
    expect(ageOn(-18 * 364 - 10, 0)).toBe(18);
    expect(ageOn(-18 * 364 - 10, 354)).toBe(19);
  });

  it("ending the day advances the clock and restores energy", () => {
    const { state, ctx } = newLife();
    const s1 = clearEvents(state, ctx);
    const tired = { ...s1, character: { ...s1.character, energy: 20 } };
    const { state: s2 } = act(tired, { type: "end_day" }, ctx);
    expect(s2.save.day).toBe(1);
    expect(s2.save.hour).toBe(7);
    expect(s2.character.energy).toBeGreaterThan(60);
  });
});

describe("activities", () => {
  it("validates location and consumes time and energy", () => {
    const { state, ctx } = newLife();
    let s = clearEvents(state, ctx);
    // Lectures are on the Quad, not at home.
    const lecture = s.enrollments.find((e) => e.courseKey === "cs101")!;
    expect(tryAct(s, { type: "activity", key: "lecture", targetId: lecture.id }, ctx).result.ok).toBe(false);

    s = act(s, { type: "travel", to: "quad" }, ctx).state;
    expect(s.character.locationKey).toBe("quad");
    const hourBefore = s.save.hour;
    const energyBefore = s.character.energy;
    const { state: after, result } = act(s, { type: "activity", key: "lecture", targetId: lecture.id }, ctx);
    expect(after.save.hour).toBeGreaterThan(hourBefore);
    expect(after.character.energy).toBeLessThan(energyBefore);
    expect(after.enrollments.find((e) => e.id === lecture.id)!.sessionsAttended).toBe(1);
    expect(result.changes.some((c) => c.kind === "academic")).toBe(true);
    // Can't attend the same lecture twice.
    expect(tryAct(after, { type: "activity", key: "lecture", targetId: lecture.id }, ctx).result.ok).toBe(false);
  });

  it("refuses actions when there isn't enough time or energy", () => {
    const { state, ctx } = newLife();
    const s = clearEvents(state, ctx);
    const late = { ...s, save: { ...s.save, hour: 23.5 } };
    const enr = late.enrollments[0]!;
    const out = tryAct(late, { type: "activity", key: "study", targetId: enr.id }, ctx);
    expect(out.result.ok).toBe(false);
    const exhausted = { ...s, character: { ...s.character, energy: 3 } };
    const out2 = tryAct(exhausted, { type: "activity", key: "study", targetId: enr.id }, ctx);
    expect(out2.result.ok).toBe(false);
  });

  it("never mutates the input state", () => {
    const { state, ctx } = newLife();
    const snapshot = JSON.stringify(state);
    performAction(state, { type: "travel", to: "penhallow_library" }, ctx);
    performAction(state, { type: "end_day" }, ctx);
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it("produces identical outcomes when an action is replayed from the same state", () => {
    const { state, ctx } = newLife();
    const s = clearEvents(state, ctx);
    const a = performAction(s, { type: "skip", span: "week", routine: "balanced" }, testCtx("x"));
    const b = performAction(s, { type: "skip", span: "week", routine: "balanced" }, testCtx("x"));
    expect(a.state).toEqual(b.state);
  });
});

describe("skills", () => {
  it("study raises skill levels and course understanding", () => {
    const { state, ctx } = newLife();
    let s = clearEvents(state, ctx);
    s = act(s, { type: "travel", to: "penhallow_library" }, ctx).state;
    const before = skillLevel(s, "programming");
    const enr = s.enrollments.find((e) => e.courseKey === "cs101")!;
    for (let i = 0; i < 3; i++) s = act(s, { type: "activity", key: "study", targetId: enr.id }, ctx).state;
    expect(skillLevel(s, "programming")).toBeGreaterThan(before);
    const after = s.enrollments.find((e) => e.id === enr.id)!;
    expect(after.mastery).toBeGreaterThan(0);
    expect(after.assignmentProgress).toBeGreaterThan(90);
  });
});

describe("finances", () => {
  it("records every change as a transaction and blocks unaffordable spending", () => {
    const { state, ctx } = newLife();
    const tx = makeTx(structuredClone(state), ctx);
    const start = cash(tx.state);
    expect(spend(tx, start + availableCredit(tx.state) + 1, "test", "Too much")).toBe(false);
    expect(cash(tx.state)).toBe(start);
    expect(spend(tx, 10_00, "food", "Lunch")).toBe(true);
    expect(cash(tx.state)).toBe(start - 10_00);
    ledgerConsistent(tx.state);
  });

  it("puts unavoidable bills on credit when cash runs out", () => {
    const { state, ctx } = newLife();
    const tx = makeTx(structuredClone(state), ctx);
    const c = cash(tx.state);
    payBill(tx, c + 200_00, "rent", "Rent");
    expect(cash(tx.state)).toBe(0);
    expect(tx.state.accounts.find((a) => a.kind === "credit")!.balanceCents).toBe(-200_00);
    expect(canAfford(tx, 1, false)).toBe(false);
    ledgerConsistent(tx.state);
  });

  it("transfers between checking and savings", () => {
    const { state, ctx } = newLife();
    const s = act(state, { type: "transfer", from: "checking", amountCents: 100_00 }, ctx).state;
    expect(s.accounts.find((a) => a.kind === "savings")!.balanceCents).toBe(100_00);
    expect(tryAct(s, { type: "transfer", from: "savings", amountCents: 1_000_00 }, ctx).result.ok).toBe(false);
    ledgerConsistent(s);
  });
});

describe("relationships and NPCs", () => {
  it("meeting someone creates a relationship, a memory and a story entry", () => {
    const { state, ctx } = newLife();
    let s = act(state, { type: "choose", eventId: state.events[0]!.id, choiceKey: "campus_walk" }, ctx).state;
    const sol = s.npcs.find((n) => n.npcKey === "sol")!;
    expect(relationshipFor(s, sol.id)?.metDay).toBe(0);
    expect(s.memories.some((m) => m.npcId === sol.id && m.kind === "first_meeting")).toBe(true);
    const theo = s.npcs.find((n) => n.npcKey === "theo")!;
    expect(relationshipFor(s, theo.id)!.closeness).toBeGreaterThan(8);
    expect(s.relationshipChanges.some((r) => r.npcId === theo.id && r.closenessDelta > 0)).toBe(true);
    // Persistent identity: the same NPC row, not a new one.
    expect(s.npcs.filter((n) => n.npcKey === "sol")).toHaveLength(1);
    s = clearEvents(s, ctx);
  });

  it("interactions require the NPC to be present and move closeness", () => {
    const { state, ctx } = newLife();
    let s = clearEvents(state, ctx);
    // Evening on a weekday: Theo is at Wexler Hall.
    s = { ...s, save: { ...s.save, hour: 19 } };
    const theo = s.npcs.find((n) => n.npcKey === "theo")!;
    expect(peopleAt(s, "fenwick_hall").some((n) => n.id === theo.id)).toBe(true);
    const before = relationshipFor(s, theo.id)!.closeness;
    s = act(s, { type: "interact", npcId: theo.id, interaction: "chat" }, ctx).state;
    expect(relationshipFor(s, theo.id)!.closeness).toBeGreaterThanOrEqual(before);
    // Ada is not here.
    const ada = s.npcs.find((n) => n.npcKey === "ada")!;
    expect(tryAct(s, { type: "interact", npcId: ada.id, interaction: "introduce" }, ctx).result.ok).toBe(false);
  });

  it("NPCs progress through their own lives over time", () => {
    const { state, ctx } = newLife();
    const s = structuredClone(state);
    s.save.day = 400;
    const tx = makeTx(s, ctx);
    for (let w = 0; w < 30; w++) {
      simulateNpcWeek(tx);
      s.save.day += 7;
    }
    const milestones = s.npcs.reduce((n, npc) => n + Object.keys(npc.progress).length, 0);
    expect(milestones).toBeGreaterThan(3);
    expect(s.posts.length).toBeGreaterThan(3);
  });
});

describe("academic progression", () => {
  it("graduating early brings an accepted full-time start date forward", () => {
    const { state, ctx } = newLife();
    const s = clearEvents(state, ctx);
    const edu = currentEducation(s)!;
    // Six terms in, every requirement met: graduation happens when term 6's grades come out.
    const template = s.enrollments[0]!;
    s.enrollments = ["cs101", "math110", "cs201", "cs220", "stat200", "cs310", "cs410"].map((courseKey, i) => ({ ...template, id: `done-${i}`, courseKey, termIndex: 0, status: "passed" as const, letter: "A" }));
    Object.assign(edu, { majorKey: "cs", termsCompleted: 5, creditsEarned: 112, creditsAttempted: 112, gradePoints: 336 });
    const gradDay = termEndDay(5) + 1;
    s.save.day = gradDay - 1;
    const soonest = gradDay + 14 + ((7 - weekday(gradDay + 14)) % 7);
    s.careers.push({
      id: "offer", saveId: s.save.id, positionKey: "lumen_junior_swe", orgKey: "lumen", trackKey: "software", kind: "full_time", level: 1,
      title: "Junior Software Engineer", status: "pending", startDay: soonest + 200, endDay: null, payCents: 80_000_00, performance: 50, metrics: {}, managerNpcId: null, lastReviewDay: null, reviewHistory: [],
    });

    const after = act(s, { type: "end_day" }, ctx).state;
    expect(currentEducation(after)).toBeUndefined();
    expect(after.education[0]!.status).toBe("graduated");
    expect(after.careers.find((c) => c.id === "offer")!.startDay).toBe(soonest);
  });

  it("a full term on autopilot produces grades, GPA and a story entry", () => {
    const { state, ctx } = newLife();
    let s = clearEvents(state, ctx);
    for (let guard = 0; guard < 40 && (currentEducation(s)?.termsCompleted ?? 0) < 1; guard++) {
      s = clearEvents(s, ctx);
      s = act(s, { type: "skip", span: "term", routine: "focused" }, ctx).state;
    }
    const edu = currentEducation(s)!;
    expect(edu.termsCompleted).toBe(1);
    expect(edu.creditsAttempted).toBe(16);
    expect(gpa(edu)).not.toBeNull();
    expect(s.enrollments.filter((e) => e.termIndex === 0).every((e) => e.letter !== null)).toBe(true);
    expect(s.story.some((e) => e.title.startsWith("Finished Fall"))).toBe(true);
    ledgerConsistent(s);
  });

  it("validates course registration", () => {
    const { state, ctx } = newLife();
    // Week 0: add/drop is open.
    expect(registrationTerm(state)).toBe(0);
    const bad = tryAct(state, { type: "register", courseKeys: ["cs101", "cs201", "writ100"] }, ctx);
    expect(bad.result.ok).toBe(false);
    const conflict = tryAct(state, { type: "register", courseKeys: ["cs101", "econ101", "bio110", "psy101", "math110"] }, ctx);
    expect(conflict.result.ok).toBe(true);
    const clash = tryAct(state, { type: "register", courseKeys: ["writ100", "math110", "stat200"] }, ctx);
    expect(clash.result.ok).toBe(false);
    expect(recommendedCourses(state).length).toBe(4);
  });
});

describe("careers", () => {
  function springReady(): { state: GameState; ctx: ReturnType<typeof testCtx> } {
    const { state, ctx } = newLife();
    const s = clearEvents(state, ctx);
    // Fast-forward to spring term of year one with a decent record.
    s.save.day = SPRING_START + 2;
    const edu = currentEducation(s)!;
    edu.termsCompleted = 1;
    edu.creditsAttempted = 16;
    edu.creditsEarned = 16;
    edu.gradePoints = 3.6 * 16;
    for (const e of s.enrollments) e.status = "passed";
    for (const row of s.skills) if (["programming", "analysis", "communication"].includes(row.skillKey)) row.xp = xpForLevel(50);
    s.character.locationKey = "quad";
    return { state: s, ctx };
  }

  it("internship applications are only open in spring and require qualifications", () => {
    const { state } = newLife();
    const lumen = POSITION_BY_KEY.lumen_swe_intern!;
    expect(applicationBlocked(state, lumen)).toMatch(/spring/);
    const { state: spring } = springReady();
    expect(applicationBlocked(spring, lumen)).toBeNull();
    const weak = structuredClone(spring);
    for (const row of weak.skills) row.xp = 0;
    expect(applicationBlocked(weak, lumen)).toMatch(/requirements/);
  });

  it("apply → interview → offer → accept → internship starts in May", () => {
    const { state, ctx } = springReady();
    let s = act(state, { type: "apply", positionKey: "lumen_swe_intern" }, ctx).state;
    expect(s.applications).toHaveLength(1);
    // Duplicate applications are rejected.
    expect(tryAct(s, { type: "apply", positionKey: "lumen_swe_intern" }, ctx).result.ok).toBe(false);
    for (let i = 0; i < 25 && !s.careers.length; i++) {
      const interview = s.events.find((e) => e.status === "pending" && e.eventKey === "interview");
      if (interview) s = act(s, { type: "choose", eventId: interview.id, choiceKey: "prepare" }, ctx).state;
      const offer = s.events.find((e) => e.status === "pending" && e.eventKey === "job_offer");
      if (offer) s = act(s, { type: "choose", eventId: offer.id, choiceKey: "accept" }, ctx).state;
      s = clearEvents(s, ctx, { interview: "prepare", job_offer: "accept" });
      if (!s.careers.length) s = act(s, { type: "end_day" }, ctx).state;
    }
    const app = s.applications[0]!;
    expect(["accepted", "rejected"]).toContain(app.status);
    if (app.status === "accepted") {
      const career = s.careers[0]!;
      expect(career.status).toBe("pending");
      expect(career.startDay % 364).toBe(INTERNSHIP_START);
      expect(s.story.some((e) => e.title.includes("Lumen Systems"))).toBe(true);
    } else {
      expect(app.note).toBeTruthy(); // rejections explain why
    }
  });

  it("a career change ends the previous full-time job when the new one starts", () => {
    const { state, ctx } = newLife();
    const s = clearEvents(state, ctx);
    const edu = currentEducation(s)!;
    edu.status = "graduated";
    edu.endDay = 0;
    s.careers.push({
      id: "old-job", saveId: s.save.id, positionKey: "kestrel_junior_programmer", orgKey: "kestrel", trackKey: "software", kind: "full_time", level: 1,
      title: "Junior Gameplay Programmer", status: "active", startDay: 0, endDay: null, payCents: 72_000_00, performance: 60, metrics: {}, managerNpcId: null, lastReviewDay: 0, reviewHistory: [],
    });
    s.applications.push({ id: "app-1", saveId: s.save.id, positionKey: "lumen_junior_swe", status: "offered", appliedDay: 0, nextStepDay: 10, score: 70, note: null });
    s.events.push({ id: "ev-offer", saveId: s.save.id, eventKey: "job_offer", day: 0, status: "pending", context: { applicationId: "app-1", positionKey: "lumen_junior_swe" }, choiceKey: null, resolvedDay: null, expiresDay: 9, outcome: null });
    let after = act(s, { type: "choose", eventId: "ev-offer", choiceKey: "accept" }, ctx).state;
    const newJob = after.careers.find((c) => c.positionKey === "lumen_junior_swe")!;
    expect(newJob.status).toBe("pending");
    for (let i = 0; i < 16; i++) after = clearEvents(act(after, { type: "end_day" }, ctx).state, ctx);
    expect(after.careers.find((c) => c.id === "old-job")!.status).toBe("quit");
    expect(after.careers.find((c) => c.positionKey === "lumen_junior_swe")!.status).toBe("active");
  });

  it("work actions differ by track and feed performance", () => {
    const { state, ctx } = newLife();
    const s = clearEvents(state, ctx);
    s.save.hour = 8;
    s.careers.push({
      id: "job", saveId: s.save.id, positionKey: "harrow_analyst", orgKey: "harrow_vale", trackKey: "consulting", kind: "full_time", level: 1,
      title: "Business Analyst", status: "active", startDay: 0, endDay: null, payCents: 82_000_00, performance: 50,
      metrics: { engagementDue: 27, engRigor: 0, engOutput: 0, engClient: 0 }, managerNpcId: null, lastReviewDay: 0, reviewHistory: [],
    });
    const after = act(s, { type: "work", careerId: "job", focus: "model" }, ctx).state;
    const job = after.careers.find((c) => c.id === "job")!;
    expect(job.metrics.engRigor).toBeGreaterThan(0);
    expect(after.character.locationKey).toBe("harrow_vale_office");
    // Sprint focuses don't exist on consulting.
    expect(tryAct(s, { type: "work", careerId: "job", focus: "ship" }, ctx).result.ok).toBe(false);
    // One workday per day.
    expect(tryAct(after, { type: "work", careerId: "job", focus: "deck" }, ctx).result.ok).toBe(false);
  });
});

describe("events", () => {
  it("only offers context-appropriate events", () => {
    const { state, ctx } = newLife();
    let s = clearEvents(state, ctx);
    // declare_major can't fire in the first term; graduation never fires on its own.
    for (let i = 0; i < 20; i++) s = clearEvents(act(s, { type: "end_day" }, ctx).state, ctx);
    expect(s.events.some((e) => e.eventKey === "declare_major")).toBe(false);
    expect(s.events.some((e) => e.eventKey === "graduation")).toBe(false);
    expect(s.events.some((e) => e.eventKey === "theo_struggling")).toBe(false);
  });

  it("refuses unavailable choices with a reason", () => {
    const { state, ctx } = newLife();
    const s = structuredClone(state);
    s.accounts.find((a) => a.kind === "checking")!.balanceCents = 0;
    const ev = s.events.find((e) => e.eventKey === "orientation")!;
    // The party costs $15; with an empty account (and credit available) it's still allowed,
    // but resolving a choice twice is not.
    const first = tryAct(s, { type: "choose", eventId: ev.id, choiceKey: "readings" }, ctx);
    expect(first.result.ok).toBe(true);
    const again = tryAct(first.state, { type: "choose", eventId: ev.id, choiceKey: "party" }, ctx);
    expect(again.result.ok).toBe(false);
  });
});

describe("story", () => {
  it("builds a timeline from real simulation events, with ages", () => {
    const { state, ctx } = newLife();
    let s = act(state, { type: "choose", eventId: state.events[0]!.id, choiceKey: "party" }, ctx).state;
    s = clearEvents(s, ctx);
    for (const entry of s.story) {
      expect(entry.age).toBeGreaterThanOrEqual(18);
      expect(entry.day).toBeLessThanOrEqual(s.save.day);
    }
    expect(s.story.some((e) => e.title === "Met Jonah")).toBe(true);
  });
});

describe("universities", () => {
  const offerSeed = "6f1d2c3a-0000-4000-8000-000000000001";

  it("offers one school of each type, deterministically, with distinct names", () => {
    const a = universityOffers(offerSeed);
    expect(a.map((u) => u.type)).toEqual(["public", "private", "tech"]);
    expect(universityOffers(offerSeed)).toEqual(a);
    expect(new Set(a.map((u) => u.shortName)).size).toBe(3);
  });

  it("never shortens a name to a fragment like \"East\" or \"Upper\"", () => {
    for (let i = 0; i < 200; i++) for (const u of universityOffers(`short-${i}`)) expect(u.name).toContain(u.shortName.replace(/ (State|Poly|Tech)$/, ""));
    const shorts = Array.from({ length: 200 }, (_, i) => universityOffers(`short-${i}`).map((u) => u.shortName)).flat();
    expect(shorts.filter((s) => /^(East|Upper|North|Tennant)$/.test(s))).toEqual([]);
  });

  it("gives different players different schools", () => {
    const names = new Set(Array.from({ length: 30 }, (_, i) => universityOffers(`seed-${i}`).map((u) => u.name).join("|")));
    expect(names.size).toBeGreaterThan(20);
  });

  it("enrols the player at the offer they picked and charges its tuition", () => {
    const pickType = (type: "public" | "private" | "tech") => newLife({ university: { seed: offerSeed, type } }).state;
    const cheap = pickType("public");
    const dear = pickType("private");
    const picked = universityOffers(offerSeed).find((u) => u.type === "private")!;
    expect(universityOf(dear).name).toBe(picked.name);
    expect(currentEducation(dear)?.institutionKey.startsWith("private:")).toBe(true);
    const loan = (s: GameState) => s.accounts.find((a) => a.kind === "student_loan")!.balanceCents;
    expect(loan(dear)).toBeLessThan(loan(cheap));
    ledgerConsistent(dear);
  });

  it("keeps saves from before offers existed at Ashgrove", () => {
    const { state } = newLife();
    for (const k of Object.keys(state.character.flags)) if (k.startsWith("uni")) delete state.character.flags[k];
    expect(universityOf(state)).toEqual(LEGACY_UNIVERSITY);
  });
});
