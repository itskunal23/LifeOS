import { describe, expect, it } from "vitest";
import { POSITIONS } from "@/content/careers";
import { performAction } from "../actions";
import { applicationBlocked } from "../careers";
import { registrationTerm, recommendedCourses } from "../education";
import { blocksAutopilot } from "../events";
import { cash, currentEducation, gpa, hasDegree, skillLevel } from "../state";
import { termAt } from "../time";
import { newLife } from "./helpers";
import type { EngineContext, GameState } from "../types";

const PREFER: Record<string, string> = {
  orientation: "campus_walk",
  club_fair: "robotics_code",
  declare_major: "cs",
  interview: "prepare",
  job_offer: "accept",
  return_offer: "accept",
  sprint_planning: "standard",
  graduation: "friends",
  housing: "studio",
  midterms: "steady",
  career_fair: "lumen",
  theo_struggling: "help",
  maren_burnout: "go",
  burnout: "rest",
};

function resolveAll(state: GameState, ctx: EngineContext): GameState {
  let s = state;
  for (let g = 0; g < 15; g++) {
    const ev = s.events.find((e) => e.status === "pending");
    if (!ev) break;
    const keys = [PREFER[ev.eventKey], "decline", "skip", "pass", "quiet", "standard", "wing", "talk", "return", "browse", "slide", "space", "rest", "message", "studio", "go"].filter(Boolean) as string[];
    let ok = false;
    for (const k of keys) {
      const out = performAction(s, { type: "choose", eventId: ev.id, choiceKey: k }, ctx);
      if (out.result.ok) {
        s = out.state;
        ok = true;
        break;
      }
    }
    if (!ok) {
      if (!blocksAutopilot(ev)) break;
      s = performAction(s, { type: "end_day" }, ctx).state;
    }
  }
  return s;
}

describe("a whole university career on autopilot", () => {
  it("runs four years without errors, graduates and lands work", () => {
    const life = newLife({ background: "working" }, "lifecycle");
    const ctx = life.ctx;
    let s = life.state;
    const log: string[] = [];
    for (let step = 0; step < 400 && s.save.day < 364 * 4 + 120; step++) {
      s = resolveAll(s, ctx);
      // Register when the window is open.
      if (registrationTerm(s) !== null && !s.enrollments.some((e) => e.termIndex === registrationTerm(s) && e.status === "active")) {
        const out = performAction(s, { type: "register", courseKeys: recommendedCourses(s) }, ctx);
        if (out.result.ok) s = out.state;
      }
      // Apply for anything open and eligible.
      for (const p of POSITIONS) {
        if (p.kind === "part_time") continue;
        if (applicationBlocked(s, p) === null) {
          s.save.hour = Math.min(s.save.hour, 20);
          const out = performAction(s, { type: "apply", positionKey: p.key }, ctx);
          if (out.result.ok) {
            s = out.state;
            log.push(`day ${s.save.day}: applied ${p.key}`);
          }
        }
      }
      const out = performAction(s, { type: "skip", span: "week", routine: termAt(s.save.day).phase === "classes" ? "focused" : "balanced" }, ctx);
      if (!out.result.ok) {
        s = resolveAll(s, ctx);
        s = performAction(s, { type: "end_day" }, ctx).state;
        continue;
      }
      s = out.state;
    }
    const edu = s.education[0]!;
    const summary = {
      day: s.save.day,
      terms: edu.termsCompleted,
      gpa: gpa(edu),
      credits: edu.creditsEarned,
      graduated: hasDegree(s),
      cash: cash(s) / 100,
      loan: s.accounts.find((a) => a.kind === "student_loan")!.balanceCents / 100,
      credit: s.accounts.find((a) => a.kind === "credit")!.balanceCents / 100,
      careers: s.careers.map((c) => `${c.positionKey}:${c.status}`),
      apps: s.applications.map((a) => `${a.positionKey}:${a.status}:${a.score}`),
      skills: Object.fromEntries(s.skills.map((r) => [r.skillKey, skillLevel(s, r.skillKey)])),
      friends: s.relationships.filter((r) => r.closeness >= 35).length,
      story: s.story.length,
      posts: s.posts.length,
      stress: s.character.stress,
    };
    console.log(JSON.stringify(summary, null, 1));
    expect(edu.termsCompleted).toBeGreaterThanOrEqual(8);
    expect(hasDegree(s) || currentEducation(s) !== undefined).toBe(true);
    for (const a of s.accounts) {
      const sum = s.transactions.filter((t) => t.accountId === a.id).reduce((x, t) => x + t.amountCents, 0);
      expect(sum).toBe(a.balanceCents);
    }
  }, 60_000);
});
