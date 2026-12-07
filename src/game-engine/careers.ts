import { COURSE_BY_KEY } from "@/content/academics";
import { CLUBS } from "@/content/clubs";
import { POSITION_BY_KEY, POSITIONS, TAX_RATE, TRACK_BY_KEY, type PositionDef, type Requirement, type WorkFocusDef } from "@/content/careers";
import { NPC_BY_KEY } from "@/content/npcs";
import { ORG_BY_KEY } from "@/content/world";
import { earn } from "./finance";
import { meet, adjustRelationship, remember } from "./relationships";
import { roll, rollInt } from "./rng";
import { gainSkill } from "./skills";
import { addStory, award } from "./story";
import {
  activeCareers,
  adjustStat,
  change,
  clamp,
  currentEducation,
  gpa,
  hasDegree,
  latestEducation,
  note,
  npcById,
  npcByKey,
  passedCourses,
  relationshipFor,
  round1,
  skillLevel,
  type Tx,
} from "./state";
import { academicYear, INTERNSHIP_START, INTERNSHIP_WEEKS, isWeekend, SPRING_END, termAt, weekday, YEAR_DAYS } from "./time";
import type { CareerRecord, GameState, JobApplication } from "./types";

// ── Eligibility ──────────────────────────────────────────────────────────────

export interface ReqCheck {
  label: string;
  met: boolean;
}

export function checkRequirement(state: GameState, r: Requirement): ReqCheck {
  switch (r.kind) {
    case "skill": {
      const lvl = skillLevel(state, r.key);
      return { label: `${r.key[0]!.toUpperCase()}${r.key.slice(1)} ${r.min}+ (you: ${lvl})`, met: lvl >= r.min };
    }
    case "gpa": {
      const g = gpa(currentEducation(state) ?? latestEducation(state));
      return { label: `GPA ${r.min.toFixed(1)}+ (you: ${g === null ? "none yet" : g.toFixed(2)})`, met: g !== null && g >= r.min };
    }
    case "terms": {
      const done = (currentEducation(state) ?? latestEducation(state))?.termsCompleted ?? 0;
      return { label: `${r.min}+ completed term${r.min === 1 ? "" : "s"}`, met: done >= r.min };
    }
    case "degree":
      return { label: "Bachelor's degree (or graduating this year)", met: hasDegree(state) || graduatingThisYear(state) };
    case "student":
      return { label: "Enrolled student", met: currentEducation(state) !== undefined };
    case "course":
      return { label: `Passed ${COURSE_BY_KEY[r.key]?.code ?? r.key}`, met: passedCourses(state).has(r.key) };
    case "relationship": {
      const npc = npcByKey(state, r.npcKey);
      const rel = npc ? relationshipFor(state, npc.id) : undefined;
      const def = NPC_BY_KEY[r.npcKey];
      return { label: `Know ${def?.firstName ?? r.npcKey} ${def?.lastName ?? ""}`.trim(), met: !!rel && rel.metDay !== null && rel.closeness >= r.min };
    }
    case "experience":
      return { label: `Experience in ${TRACK_BY_KEY[r.trackKey]?.name ?? r.trackKey}`, met: state.careers.some((c) => c.trackKey === r.trackKey && c.status !== "pending") };
  }
}

export function graduatingThisYear(state: GameState): boolean {
  const edu = currentEducation(state);
  return !!edu && edu.termsCompleted >= 6;
}

export function windowStatus(state: GameState, pos: PositionDef): { open: boolean; reason: string | null } {
  const t = termAt(state.save.day);
  if (pos.window === "student_anytime") return { open: true, reason: null };
  if (pos.window === "internship_season") {
    if (t.season === "spring" && (t.week ?? 99) <= 10) {
      const year = academicYear(state.save.day);
      const lined = state.careers.some((c) => c.kind === "internship" && c.startDay === year * YEAR_DAYS + INTERNSHIP_START);
      if (lined) return { open: false, reason: "You already have an internship lined up this summer." };
      return { open: true, reason: null };
    }
    return { open: false, reason: "Internship applications open in the first ten weeks of spring term." };
  }
  // graduate roles
  if (hasDegree(state) || graduatingThisYear(state)) return { open: true, reason: null };
  return { open: false, reason: "Graduate roles open in your final year." };
}

export interface PositionView {
  position: PositionDef;
  checks: ReqCheck[];
  eligible: boolean;
  window: { open: boolean; reason: string | null };
  application: JobApplication | undefined;
  holding: boolean;
}

export function positionView(state: GameState, pos: PositionDef): PositionView {
  const checks = pos.requirements.map((r) => checkRequirement(state, r));
  const application = [...state.applications].reverse().find((a) => a.positionKey === pos.key);
  const holding = state.careers.some((c) => c.positionKey === pos.key && (c.status === "active" || c.status === "pending"));
  return { position: pos, checks, eligible: checks.every((c) => c.met), window: windowStatus(state, pos), application, holding };
}

export function applicationBlocked(state: GameState, pos: PositionDef): string | null {
  const v = positionView(state, pos);
  if (v.holding) return "You already hold this role.";
  if (v.application && ["submitted", "interviewing", "offered"].includes(v.application.status)) return "Your application is in progress.";
  if (v.application && v.application.status === "rejected" && state.save.day - v.application.appliedDay < 120)
    return "You applied recently. You can reapply four months after your last application.";
  if (!v.window.open) return v.window.reason;
  if (!v.eligible) return "You don't meet the minimum requirements yet.";
  return commitmentConflict(state, pos);
}

/** Players can hold one internship per summer and one accepted full-time offer at a time. */
export function commitmentConflict(state: GameState, pos: PositionDef): string | null {
  if (pos.kind === "internship" && state.careers.some((c) => c.kind === "internship" && (c.status === "pending" || c.status === "active")))
    return "You've already committed to an internship this summer.";
  if (pos.kind === "full_time" && state.careers.some((c) => c.kind === "full_time" && c.status === "pending"))
    return "You've already accepted a full-time offer.";
  if (pos.kind === "part_time" && state.careers.some((c) => c.positionKey === pos.key && (c.status === "active" || c.status === "pending")))
    return "You already have this job.";
  return null;
}

// ── Applications ─────────────────────────────────────────────────────────────

export function apply(tx: Tx, pos: PositionDef) {
  const quick = pos.kind === "part_time";
  tx.state.applications.push({
    id: tx.ctx.newId(),
    saveId: tx.state.save.id,
    positionKey: pos.key,
    status: "submitted",
    appliedDay: tx.state.save.day,
    nextStepDay: tx.state.save.day + (quick ? rollInt(tx.state, 1, 2) : rollInt(tx.state, 5, 9)),
    score: null,
    note: null,
  });
  if (pos.kind === "internship" && !tx.state.character.flags.firstInternshipApp) {
    tx.state.character.flags.firstInternshipApp = tx.state.save.day;
  }
  change(tx, { kind: "career", label: `Applied: ${pos.title}, ${ORG_BY_KEY[pos.orgKey]?.name}`, tone: "neutral" });
}

export function applicationScore(state: GameState, pos: PositionDef): { score: number; factors: string[] } {
  const factors: string[] = [];
  let skill = 0;
  let weights = 0;
  for (const [k, w] of Object.entries(pos.scoring)) {
    skill += skillLevel(state, k as never) * (w ?? 0);
    weights += w ?? 0;
  }
  let score = weights ? skill / weights : 0;
  const g = gpa(currentEducation(state) ?? latestEducation(state));
  if (g !== null) {
    const bonus = (g - 3.0) * 10;
    score += bonus;
    if (bonus >= 4) factors.push("strong grades");
    if (bonus <= -5) factors.push("grades held you back");
  }
  const sameTrack = state.careers.filter((c) => c.trackKey === pos.trackKey && c.status !== "pending" && c.kind !== "part_time");
  if (sameTrack.length) {
    score += 9;
    factors.push("relevant experience");
  } else if (state.careers.some((c) => c.kind === "internship" && c.status === "completed")) {
    score += 5;
    factors.push("internship experience");
  }
  if (state.character.flags.researchCredit && pos.trackKey === "software") {
    score += 6;
    factors.push("research experience");
  }
  const family = TRACK_BY_KEY[pos.trackKey]?.family;
  if (family && state.character.flags[`credit_${family}`]) {
    score += 8;
    factors.push(family === "creative" ? "a strong portfolio" : "real experience in the field");
  }
  const projects = Number(state.character.flags.projects ?? 0);
  if (projects > 0 && pos.trackKey === "software") {
    score += Math.min(8, projects * 2);
    factors.push("personal projects");
  }
  const clubBoost = state.clubs.some((m) => {
    const club = CLUBS.find((c) => c.key === m.clubKey);
    return !!club && m.standing >= 50 && club.skills.some((s) => s in pos.scoring);
  });
  if (clubBoost) {
    score += 4;
    factors.push("club involvement");
  }
  if (Number(state.character.flags.cvReviewedDay ?? -999) > state.save.day - 60) {
    score += 3;
    factors.push("a polished CV");
  }
  for (const key of pos.contactNpcKeys) {
    const npc = npcByKey(state, key);
    const rel = npc ? relationshipFor(state, npc.id) : undefined;
    if (npc && rel && rel.metDay !== null && rel.closeness >= 40) {
      score += 7;
      factors.push(`a referral from ${npc.firstName}`);
      break;
    }
  }
  return { score, factors };
}

function weakestSkill(state: GameState, pos: PositionDef): string | null {
  let worst: { k: string; gap: number } | null = null;
  for (const r of pos.requirements) {
    if (r.kind !== "skill") continue;
    const gap = r.min + 15 - skillLevel(state, r.key);
    if (gap > 0 && (!worst || gap > worst.gap)) worst = { k: r.key, gap };
  }
  return worst ? worst.k : null;
}

/** Daily: move applications forward when their next step is due. */
export function processApplications(tx: Tx) {
  const { state } = tx;
  for (const app of state.applications) {
    if (app.nextStepDay > state.save.day) continue;
    const pos = POSITION_BY_KEY[app.positionKey];
    if (!pos) continue;
    const org = ORG_BY_KEY[pos.orgKey]?.name ?? pos.orgKey;
    if (app.status === "submitted") {
      const { score, factors } = applicationScore(state, pos);
      const noisy = score + (roll(state) - 0.5) * 12;
      app.score = round1(noisy);
      if (pos.bar === 0) {
        offer(tx, app, pos);
        continue;
      }
      if (noisy >= pos.bar) {
        app.status = "interviewing";
        app.nextStepDay = state.save.day + 6;
        app.note = factors.length ? `They noticed ${factors.join(", ")}.` : null;
        createEvent(tx, "interview", { applicationId: app.id, positionKey: pos.key }, 5);
        note(tx, `${org} wants to interview you for ${pos.title}.`);
      } else {
        app.status = "rejected";
        const weak = weakestSkill(state, pos);
        app.note = weak
          ? `Close, but not this time. Stronger ${weak} would make the difference.`
          : `A competitive round. ${org} went with candidates with more experience.`;
        note(tx, `${org} passed on your application for ${pos.title}.`);
        tx.changes.push({ kind: "career", label: `${org}: application unsuccessful`, tone: "negative" });
      }
    } else if (app.status === "interviewing" && app.note?.startsWith("interviewed:")) {
      const perf = Number(app.note.split(":")[1] ?? 0);
      const final = (app.score ?? 0) * 0.6 + perf * 0.4 + (roll(state) - 0.5) * 8;
      if (final >= pos.bar + 2) {
        offer(tx, app, pos);
      } else {
        app.status = "rejected";
        app.note = perf < 50 ? "The interview didn't land. Preparation and practice would help next time." : "They chose another candidate after a close final round.";
        note(tx, `${org} won't be making you an offer for ${pos.title}.`);
        tx.changes.push({ kind: "career", label: `${org}: no offer`, tone: "negative" });
      }
    } else if (app.status === "offered") {
      // Offer lapsed without an answer.
      app.status = "expired";
    }
  }
}

function offer(tx: Tx, app: JobApplication, pos: PositionDef) {
  app.status = "offered";
  app.nextStepDay = tx.state.save.day + 10;
  createEvent(tx, "job_offer", { applicationId: app.id, positionKey: pos.key }, 9);
  tx.changes.push({ kind: "career", label: `Offer: ${pos.title}, ${ORG_BY_KEY[pos.orgKey]?.name}`, tone: "positive" });
}

export function startDayFor(state: GameState, pos: PositionDef): number {
  const day = state.save.day;
  if (pos.kind === "part_time") return day;
  if (pos.kind === "internship") return academicYear(day) * YEAR_DAYS + INTERNSHIP_START;
  // Full-time: two weeks after graduation, or next Monday if already graduated.
  if (hasDegree(state)) return day + (7 - weekday(day)) + 7;
  const edu = currentEducation(state)!;
  // The last spring term needed to reach 8 terms (or the current one, if later).
  const finalSpring = Math.max(7, edu.termsCompleted % 2 === 0 ? edu.termsCompleted + 1 : edu.termsCompleted);
  const base = Math.floor(finalSpring / 2) * YEAR_DAYS + SPRING_END + 15;
  return base + ((7 - weekday(base)) % 7); // the Monday ~2–3 weeks after spring term
}

export function acceptOffer(tx: Tx, app: JobApplication) {
  const pos = POSITION_BY_KEY[app.positionKey]!;
  const track = TRACK_BY_KEY[pos.trackKey]!;
  app.status = "accepted";
  // Accepting a role withdraws every other open application of the same kind.
  for (const other of tx.state.applications) {
    if (other.id === app.id || POSITION_BY_KEY[other.positionKey]?.kind !== pos.kind) continue;
    if (["submitted", "interviewing", "offered"].includes(other.status)) {
      other.status = "declined";
      other.note = "Withdrawn after you accepted another offer.";
    }
  }
  for (const ev of tx.state.events) {
    if (ev.eventKey === "interview" && ev.status === "pending" && POSITION_BY_KEY[String(ev.context.positionKey)]?.kind === pos.kind) {
      ev.status = "resolved";
      ev.choiceKey = "withdrawn";
      ev.resolvedDay = tx.state.save.day;
      ev.outcome = "Withdrawn after you accepted another offer.";
    }
  }
  for (const ev of tx.state.events) {
    if (ev.eventKey === "job_offer" && ev.status === "pending" && ev.context.applicationId !== app.id) {
      const otherPos = POSITION_BY_KEY[String(ev.context.positionKey)];
      if (otherPos?.kind === pos.kind) {
        ev.status = "resolved";
        ev.choiceKey = "decline";
        ev.resolvedDay = tx.state.save.day;
        ev.outcome = "Withdrawn after you accepted another offer.";
      }
    }
  }
  const manager = pos.managerNpcKey ? npcByKey(tx.state, pos.managerNpcKey) : undefined;
  const startDay = startDayFor(tx.state, pos);
  const record: CareerRecord = {
    id: tx.ctx.newId(),
    saveId: tx.state.save.id,
    positionKey: pos.key,
    orgKey: pos.orgKey,
    trackKey: pos.trackKey,
    kind: pos.kind,
    level: pos.level,
    title: pos.title,
    status: startDay <= tx.state.save.day ? "active" : "pending",
    startDay,
    endDay: null,
    payCents: pos.payCents,
    performance: 50,
    metrics: {},
    managerNpcId: manager?.id ?? null,
    lastReviewDay: null,
    reviewHistory: [],
  };
  tx.state.careers.push(record);
  if (record.status === "active") beginCareer(tx, record);
  const org = ORG_BY_KEY[pos.orgKey]?.name ?? pos.orgKey;
  addStory(tx, {
    category: "career",
    title: `Accepted ${pos.kind === "internship" ? "an internship" : pos.kind === "full_time" ? "a job" : "a part-time job"} at ${org}`,
    body: `${pos.title}. ${track.name}.`,
    significance: pos.kind === "part_time" ? 1 : 2,
  });
}

export function beginCareer(tx: Tx, c: CareerRecord) {
  c.status = "active";
  c.lastReviewDay = tx.state.save.day;
  const track = TRACK_BY_KEY[c.trackKey]!;
  if (track.mechanic === "sprint") {
    c.metrics.sprintStart = tx.state.save.day;
    c.metrics.sprintCommit = 12;
    c.metrics.sprintDelivered = 0;
  }
  if (track.mechanic === "engagement") newEngagement(tx, c);
  // Ending a previous full-time role when the new one starts: a career change.
  if (c.kind === "full_time") {
    for (const other of tx.state.careers) {
      if (other.id !== c.id && other.kind === "full_time" && other.status === "active") {
        other.status = "quit";
        other.endDay = tx.state.save.day;
        addStory(tx, { category: "career", title: `Left ${ORG_BY_KEY[other.orgKey]?.name}`, body: `Moved on after ${Math.round((tx.state.save.day - other.startDay) / 30)} months as ${other.title}.`, significance: 2 });
      }
    }
    award(tx, "first_job");
  }
  if (c.kind === "internship") award(tx, "first_internship");
  const manager = c.managerNpcId ? npcById(tx.state, c.managerNpcId) : undefined;
  if (manager) {
    meet(tx, manager, ORG_BY_KEY[c.orgKey]?.locationKey ?? "quad");
    const rel = relationshipFor(tx.state, manager.id);
    if (rel && !rel.roles.includes("manager")) rel.roles.push("manager");
  }
  const org = ORG_BY_KEY[c.orgKey]?.name ?? c.orgKey;
  if (c.kind !== "part_time") {
    addStory(tx, { category: "career", title: `First day at ${org}`, body: `Started as ${c.title}.`, significance: c.kind === "full_time" ? 3 : 2 });
  }
  tx.changes.push({ kind: "career", label: `Started: ${c.title}, ${org}`, tone: "positive" });
}

const CLIENTS = [
  "Port of Larkhaven: berth scheduling",
  "St. Aurelia: outpatient wait times",
  "Calloway Freight: route network review",
  "Larkhaven City Council: bus network redesign",
  "Mareth Foods: supplier consolidation",
  "Northline Credit Union: branch strategy",
];

function newEngagement(tx: Tx, c: CareerRecord) {
  c.metrics.engagementStart = tx.state.save.day;
  c.metrics.engagementDue = tx.state.save.day + 27;
  c.metrics.engRigor = 0;
  c.metrics.engOutput = 0;
  c.metrics.engClient = 0;
  c.metrics.engagementClient = rollInt(tx.state, 0, CLIENTS.length - 1);
}

export function engagementClient(c: CareerRecord): string {
  return CLIENTS[c.metrics.engagementClient ?? 0] ?? CLIENTS[0]!;
}

// ── Work ─────────────────────────────────────────────────────────────────────

export function isWorkday(c: CareerRecord, day: number): boolean {
  if (c.kind === "part_time") return false; // part-time is shift-based, no fixed days
  return !isWeekend(day);
}

export function workedToday(c: CareerRecord, day: number): boolean {
  return c.metrics.lastWorkDay === day;
}

export function workFocus(c: CareerRecord, focusKey: string): WorkFocusDef | undefined {
  return TRACK_BY_KEY[c.trackKey]?.focuses.find((f) => f.key === focusKey);
}

const CREATIVE_MILESTONES = {
  first: { title: "Your first piece went out into the world", body: "Somewhere in Larkhaven, a stranger is looking at something you made." },
  credit: { title: "Built a portfolio people ask about", body: "Four finished pieces you're proud of. Studios have started replying to your emails." },
  good: "Something good happened on the page today. You can feel it.",
  bad: "You made something, then unmade most of it. That's the job.",
};

/** Resolve a day (or shift) of work. Returns a short narrative line. */
export function doWork(tx: Tx, c: CareerRecord, focus: WorkFocusDef, overtime: boolean): string {
  const { state } = tx;
  const track = TRACK_BY_KEY[c.trackKey]!;
  const primary = skillLevel(state, focus.skill);
  const secondary = focus.secondary ? skillLevel(state, focus.secondary) : primary;
  const energyFactor = state.character.energy < 30 ? 0.75 : 1;
  const output = clamp(((primary * 0.7 + secondary * 0.3) / 100) * energyFactor * (0.75 + roll(state) * 0.5) * (overtime ? 1.45 : 1), 0, 1.6);

  c.metrics.lastWorkDay = state.save.day;
  c.metrics[focus.metric] = round1((c.metrics[focus.metric] ?? 0) + output * 10);
  // Performance is a moving average of how well each day goes.
  const dayScore = 35 + output * 65;
  c.performance = round1(clamp(c.performance * 0.92 + dayScore * 0.08, 0, 100));

  gainSkill(tx, focus.skill, 6 + (overtime ? 2 : 0));
  if (focus.secondary) gainSkill(tx, focus.secondary, 3);
  adjustStat(tx, "stress", focus.stress + (overtime ? 8 : 0));

  const manager = c.managerNpcId ? npcById(state, c.managerNpcId) : undefined;
  let line = "";
  switch (track.mechanic) {
    case "sprint": {
      const points = focus.key === "ship" ? output * 3.2 : focus.key === "design" ? output * 0.8 : output * 1.2;
      c.metrics.sprintDelivered = round1((c.metrics.sprintDelivered ?? 0) + points);
      if (focus.key === "fix") c.metrics.bugs = (c.metrics.bugs ?? 0) + Math.round(output * 4);
      line =
        output > 0.8
          ? `${focus.label}: a strong day. ${round1(points)} points of sprint work moved to done.`
          : output > 0.45
            ? `${focus.label}: steady progress. ${round1(points)} points closer to the sprint goal.`
            : `${focus.label}: a grind. Not much to show for it today.`;
      break;
    }
    case "engagement": {
      const key = focus.metric === "rigor" ? "engRigor" : focus.metric === "output" ? "engOutput" : focus.metric === "client" ? "engClient" : null;
      if (key) c.metrics[key] = round1((c.metrics[key] ?? 0) + output * 14);
      line = output > 0.8 ? `${focus.label}: excellent work, the kind ${manager?.firstName ?? "your manager"} notices.` : output > 0.45 ? `${focus.label}: solid progress on the ${engagementClient(c).split(": ")[0]} engagement.` : `${focus.label}: slow going. The deadline doesn't care.`;
      break;
    }
    case "shift": {
      const tips = Math.round(400 + roll(state) * 1800);
      const pay = Math.round(c.payCents * focus.hours) + tips;
      earn(tx, pay, "income", `${ORG_BY_KEY[c.orgKey]?.name} shift (incl. $${(tips / 100).toFixed(2)} tips)`);
      c.metrics.shifts = (c.metrics.shifts ?? 0) + 1;
      line = output > 0.6 ? "A busy shift that flew by. The regulars are starting to know your name." : "A long shift. Your feet hurt, but you got paid.";
      break;
    }
    case "portfolio": {
      // Student jobs are paid per hour; graduate roles are salaried like everyone else.
      if (c.kind === "part_time") earn(tx, Math.round(c.payCents * focus.hours), "income", `${ORG_BY_KEY[c.orgKey]?.name} ${track.family === "creative" ? "commission" : "shift"}`);
      c.metrics.portfolio = round1((c.metrics.portfolio ?? 0) + output * (focus.metric === "portfolio" ? 7 : 3));
      const m = track.milestones ?? CREATIVE_MILESTONES;
      // Milestones are per career family, so a student job and the graduate role build one record.
      const piecesFlag = `${track.family}Pieces`;
      const creditFlag = `credit_${track.family}`;
      const pieces = Math.floor((c.metrics.portfolio ?? 0) / 25);
      if (pieces > Number(state.character.flags[piecesFlag] ?? 0)) {
        state.character.flags[piecesFlag] = pieces;
        if (pieces === 1) addStory(tx, { category: "career", ...m.first, significance: 2 });
        if (pieces === 4 && !state.character.flags[creditFlag]) {
          state.character.flags[creditFlag] = true;
          addStory(tx, { category: "career", ...m.credit, significance: 2 });
        }
      }
      line = focus.key === "pitch" ? (output > 0.7 ? "It landed. The room stopped taking notes and started nodding." : "They'll \"take it away and think\". You know what that means.") : output > 0.7 ? m.good : m.bad;
      break;
    }
    case "research": {
      const pay = Math.round(c.payCents * focus.hours);
      earn(tx, pay, "income", "Research assistant hours");
      c.metrics.findings = round1((c.metrics.findings ?? 0) + output * 7);
      if ((c.metrics.findings ?? 0) >= 100 && !state.character.flags.researchCredit) {
        state.character.flags.researchCredit = true;
        addStory(tx, { category: "career", title: "Credited on a research result", body: "Prof. Brandt's group acknowledged your work in their findings. It'll look good on every application from here on.", significance: 2 });
      }
      line = output > 0.6 ? "The simulation finally converged. Brandt nodded at the plot, which is high praise." : "Three hours of reading other people's code. Progress is slow in research.";
      break;
    }
  }
  if (manager && output > 0.85 && roll(state) < 0.3) {
    adjustRelationship(tx, manager, { closeness: 2, trust: 2 }, `Did good work for ${manager.firstName}`);
  }
  change(tx, { kind: "career", label: output > 0.8 ? "A strong day at work" : output > 0.45 ? "A steady day at work" : "A rough day at work", tone: output > 0.45 ? "positive" : "negative" });
  return line;
}

// ── Daily career ticks ───────────────────────────────────────────────────────

const RATINGS = [
  { min: 80, rating: "Outstanding", raise: 0.06 },
  { min: 65, rating: "Exceeds expectations", raise: 0.04 },
  { min: 45, rating: "Meets expectations", raise: 0.025 },
  { min: 0, rating: "Below expectations", raise: 0 },
];

export function endOfDayCareers(tx: Tx) {
  const { state } = tx;
  for (const c of activeCareers(state)) {
    if (isWorkday(c, state.save.day) && !workedToday(c, state.save.day) && c.metrics.ptoDay !== state.save.day && state.save.day >= c.startDay) {
      c.performance = round1(Math.max(0, c.performance - 6));
      c.metrics.absences = (c.metrics.absences ?? 0) + 1;
      const manager = c.managerNpcId ? npcById(state, c.managerNpcId) : undefined;
      if (manager) adjustRelationship(tx, manager, { closeness: -2, trust: -4 }, "Didn't show up to work without notice");
      note(tx, `You didn't show up at ${ORG_BY_KEY[c.orgKey]?.name} today. People noticed.`);
    }
  }
}

export function startOfDayCareers(tx: Tx) {
  const { state } = tx;
  const day = state.save.day;
  for (const c of state.careers) {
    if (c.status === "pending" && c.startDay <= day) beginCareer(tx, c);
  }
  for (const c of activeCareers(state)) {
    const track = TRACK_BY_KEY[c.trackKey]!;
    const daysIn = day - c.startDay;
    // Pay: internships weekly on Friday; full-time every second Friday.
    if (weekday(day) === 4 && daysIn > 0) {
      if (c.kind === "internship") earn(tx, Math.round(c.payCents * (1 - TAX_RATE)), "income", `${ORG_BY_KEY[c.orgKey]?.name} internship stipend`);
      if (c.kind === "full_time" && Math.floor(daysIn / 7) % 2 === 1) {
        earn(tx, Math.round((c.payCents / 26) * (1 - TAX_RATE)), "income", `${ORG_BY_KEY[c.orgKey]?.name} salary`);
      }
    }
    // Sprint boundaries every two weeks.
    if (track.mechanic === "sprint" && c.metrics.sprintStart !== undefined && day - c.metrics.sprintStart >= 14) closeSprint(tx, c);
    // Engagement deadlines.
    if (track.mechanic === "engagement" && c.metrics.engagementDue !== undefined && day >= c.metrics.engagementDue) closeEngagement(tx, c);
    // Internship end.
    if (c.kind === "internship" && daysIn >= INTERNSHIP_WEEKS * 7) finishInternship(tx, c);
    // Quarterly reviews for full-time roles.
    else if (c.kind === "full_time" && c.lastReviewDay !== null && day - c.lastReviewDay >= 91) review(tx, c);
    // Part-time promotion (barista → shift lead).
    else if (c.kind === "part_time" && track.key === "service" && c.level === 0 && (c.metrics.shifts ?? 0) >= 24 && c.performance >= 62) {
      c.level = 1;
      c.title = "Shift Lead";
      c.payCents = Math.round(c.payCents * 1.15);
      addStory(tx, { category: "career", title: "Promoted to shift lead at The Grindstone", body: "Luca handed you the keys and a list of everyone's allergies.", significance: 1 });
    }
  }
}

function closeSprint(tx: Tx, c: CareerRecord) {
  const commit = c.metrics.sprintCommit ?? 12;
  const delivered = c.metrics.sprintDelivered ?? 0;
  const ratio = delivered / commit;
  const stretch = commit >= 16;
  let delta: number;
  let text: string;
  if (ratio >= 1) {
    delta = stretch ? 9 : commit <= 8 ? 2 : 5;
    text = `Sprint closed: delivered ${round1(delivered)} of ${commit} points committed. ${stretch ? "A stretch goal, met." : "On target."}`;
  } else if (ratio >= 0.75) {
    delta = 0;
    text = `Sprint closed: ${round1(delivered)} of ${commit} points. Close, with some work carried over.`;
  } else {
    delta = stretch ? -8 : -5;
    text = `Sprint closed: only ${round1(delivered)} of ${commit} points delivered. The team had to pick up the slack.`;
  }
  c.performance = round1(clamp(c.performance + delta, 0, 100));
  c.metrics.sprintsClosed = (c.metrics.sprintsClosed ?? 0) + 1;
  c.metrics.sprintStart = tx.state.save.day;
  c.metrics.sprintDelivered = 0;
  c.metrics.sprintCommit = 12;
  note(tx, text);
  tx.changes.push({ kind: "career", label: "Sprint review", delta, tone: delta > 0 ? "positive" : delta < 0 ? "negative" : "neutral" });
  createEvent(tx, "sprint_planning", { careerId: c.id }, 2);
}

function closeEngagement(tx: Tx, c: CareerRecord) {
  const r = c.metrics.engRigor ?? 0;
  const o = c.metrics.engOutput ?? 0;
  const cl = c.metrics.engClient ?? 0;
  const parts = [r, o, cl].map((v) => Math.min(100, v * 1.6));
  // Clients need all three: a weak link drags satisfaction down.
  const satisfaction = Math.round(0.45 * Math.min(...parts) + 0.55 * (parts.reduce((a, b) => a + b, 0) / 3));
  const delta = satisfaction >= 75 ? 8 : satisfaction >= 55 ? 3 : satisfaction >= 40 ? -2 : -7;
  c.performance = round1(clamp(c.performance + delta, 0, 100));
  c.metrics.engagementsClosed = (c.metrics.engagementsClosed ?? 0) + 1;
  const client = engagementClient(c).split(": ")[0];
  const weakest = parts[0]! <= parts[1]! && parts[0]! <= parts[2]! ? "the numbers" : parts[1]! <= parts[2]! ? "the deliverables" : "the relationship";
  note(tx, `Engagement wrapped: ${client} rated the work ${satisfaction}/100.${satisfaction < 60 ? ` The weak spot was ${weakest}.` : ""}`);
  tx.changes.push({ kind: "career", label: `Client satisfaction ${satisfaction}`, delta, tone: delta > 0 ? "positive" : "negative" });
  if (satisfaction >= 80) addStory(tx, { category: "career", title: `${client} engagement: a standout result`, body: `Client satisfaction ${satisfaction}/100.`, significance: 1 });
  newEngagement(tx, c);
}

function review(tx: Tx, c: CareerRecord) {
  const { state } = tx;
  const r = RATINGS.find((x) => c.performance >= x.min)!;
  c.lastReviewDay = state.save.day;
  c.payCents = Math.round(c.payCents * (1 + r.raise));
  const manager = c.managerNpcId ? npcById(state, c.managerNpcId) : undefined;
  const noteText = r.rating === "Below expectations" ? "Let's talk about what's getting in the way." : r.raise >= 0.04 ? "Keep doing exactly this." : "Solid quarter.";
  c.reviewHistory.push({ day: state.save.day, rating: r.rating, note: noteText });
  tx.changes.push({ kind: "career", label: `Quarterly review: ${r.rating}`, tone: r.raise > 0.025 ? "positive" : r.raise === 0 ? "negative" : "neutral" });
  if (manager) {
    tx.state.messages.push({
      id: tx.ctx.newId(),
      saveId: state.save.id,
      npcId: manager.id,
      fromPlayer: false,
      day: state.save.day,
      hour: state.save.hour,
      body: `Your quarterly review is in: ${r.rating}.${r.raise ? ` That comes with a ${(r.raise * 100).toFixed(1)}% raise.` : ""} ${noteText}`,
      read: false,
    });
  }
  // Two consecutive poor reviews end the job.
  const last2 = c.reviewHistory.slice(-2);
  if (last2.length === 2 && last2.every((x) => x.rating === "Below expectations")) {
    c.status = "let_go";
    c.endDay = state.save.day;
    addStory(tx, { category: "career", title: `Let go from ${ORG_BY_KEY[c.orgKey]?.name}`, body: "Two difficult quarters in a row. It stings, and it's survivable.", significance: 3 });
    adjustStat(tx, "wellbeing", -20);
    adjustStat(tx, "stress", 15);
    return;
  }
  tryPromotion(tx, c);
}

export function promotionOutlook(state: GameState, c: CareerRecord): { next: string | null; missing: string[] } {
  const track = TRACK_BY_KEY[c.trackKey]!;
  const next = track.levels.find((l) => l.level === c.level + 1);
  if (!next || c.kind !== "full_time") return { next: null, missing: [] };
  const missing: string[] = [];
  const atLevelSince = Number(c.metrics.levelSince ?? c.startDay);
  const daysLeft = next.minDays - (state.save.day - atLevelSince);
  if (daysLeft > 0) missing.push(`${Math.ceil(daysLeft / 30)} more months at this level`);
  if (c.performance < next.minPerformance) missing.push(`Performance ${next.minPerformance}+ (now ${Math.round(c.performance)})`);
  if (next.skill && skillLevel(state, next.skill.key) < next.skill.min) missing.push(`${next.skill.key} ${next.skill.min}+ (now ${skillLevel(state, next.skill.key)})`);
  return { next: next.title, missing };
}

function tryPromotion(tx: Tx, c: CareerRecord) {
  const { state } = tx;
  const outlook = promotionOutlook(state, c);
  if (!outlook.next || outlook.missing.length) return;
  const track = TRACK_BY_KEY[c.trackKey]!;
  const next = track.levels.find((l) => l.level === c.level + 1)!;
  c.level = next.level;
  c.title = next.title;
  c.payCents = Math.max(next.annualCents, Math.round(c.payCents * 1.1));
  c.metrics.levelSince = state.save.day;
  addStory(tx, { category: "career", title: `Promoted to ${next.title}`, body: `At ${ORG_BY_KEY[c.orgKey]?.name}. New salary $${Math.round(c.payCents / 100).toLocaleString("en-US")}.`, significance: 3 });
  award(tx, "promoted");
  const manager = c.managerNpcId ? npcById(state, c.managerNpcId) : undefined;
  if (manager) remember(tx, manager, "milestone", `Promoted ${state.character.firstName} to ${next.title}.`, 3);
}

const RETURN_OFFER: Record<string, string> = {
  lumen_swe_intern: "lumen_junior_swe",
  kestrel_game_intern: "kestrel_junior_programmer",
  fernbank_growth_intern: "fernbank_ops_associate",
  harrow_analyst_intern: "harrow_analyst",
};

function finishInternship(tx: Tx, c: CareerRecord) {
  const { state } = tx;
  c.status = "completed";
  c.endDay = state.save.day;
  const org = ORG_BY_KEY[c.orgKey]?.name ?? c.orgKey;
  const strong = c.performance >= 66;
  addStory(tx, {
    category: "career",
    title: `Finished internship at ${org}`,
    body: strong ? "Strong final evaluation." : "A useful summer, if not a spectacular one.",
    significance: 2,
  });
  const ftKey = RETURN_OFFER[c.positionKey];
  const graduatingSoon = (currentEducation(state)?.termsCompleted ?? 0) >= 4 || hasDegree(state);
  if (strong && ftKey && graduatingSoon) {
    const app: JobApplication = {
      id: tx.ctx.newId(),
      saveId: state.save.id,
      positionKey: ftKey,
      status: "offered",
      appliedDay: state.save.day,
      nextStepDay: state.save.day + 30,
      score: c.performance,
      note: "Return offer from your internship.",
    };
    state.applications.push(app);
    createEvent(tx, "return_offer", { applicationId: app.id, positionKey: ftKey }, 28);
    award(tx, "return_offer");
  } else if (strong) {
    state.character.flags[`strongIntern_${c.orgKey}`] = true;
    note(tx, `${org} said they'd love to see your application when you're closer to graduating.`);
  }
}

export function quitCareer(tx: Tx, c: CareerRecord) {
  c.status = "quit";
  c.endDay = tx.state.save.day;
  const org = ORG_BY_KEY[c.orgKey]?.name ?? c.orgKey;
  addStory(tx, { category: "career", title: `Left ${org}`, body: `Stepped away from ${c.title}.`, significance: c.kind === "full_time" ? 2 : 1 });
}

// Event creation lives here to avoid an import cycle with events.ts.
export function createEvent(tx: Tx, eventKey: string, context: Record<string, string | number>, expiresIn: number | null) {
  tx.state.events.push({
    id: tx.ctx.newId(),
    saveId: tx.state.save.id,
    eventKey,
    day: tx.state.save.day,
    status: "pending",
    context,
    choiceKey: null,
    resolvedDay: null,
    expiresDay: expiresIn === null ? null : tx.state.save.day + expiresIn,
    outcome: null,
  });
}

export { POSITIONS };
