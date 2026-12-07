import { COURSE_BY_KEY } from "@/content/academics";
import { CLUB_BY_KEY } from "@/content/clubs";
import { TRACK_BY_KEY, CREDIT_MONTHLY_INTEREST, LIVING_MONTHLY_CENTS, LOAN_GRACE_DAYS, LOAN_MONTHLY_INTEREST, ROOM_AND_PHONE_MONTHLY_CENTS, SAVINGS_MONTHLY_INTEREST } from "@/content/careers";
import { BACKGROUND_BY_KEY } from "@/content/skills";
import { createEvent, doWork, endOfDayCareers, isWorkday, processApplications, startOfDayCareers, workedToday } from "./careers";
import { attendMeeting, activeClubs } from "./clubs";
import { attendLecture, chargeTermFees, endOfDayAcademics, gradeTerm, graduate, graduationStatus, lecturesToday, newEnrollment, recommendedCourses, study, enrollmentsForTerm } from "./education";
import { blocksAutopilot, expireEvents, triggerEvents } from "./events";
import { earn, payBill, post } from "./finance";
import { simulateNpcWeek, sendNpcMessage, reached, npcLocation } from "./npcs";
import { adjustRelationship, decayRelationships, meet } from "./relationships";
import { gainSkill } from "./skills";
import { addStory, checkAchievements, checkGoals } from "./story";
import {
  account,
  activeCareers,
  activeEnrollments,
  adjustStat,
  cash,
  clamp,
  currentEducation,
  gpa,
  hasDegree,
  netWorth,
  npcByKey,
  playerAge,
  primaryCareer,
  relationshipFor,
  round1,
  skillLevel,
  type Tx,
} from "./state";
import { DAY_START_HOUR, daysUntilBirthday, monthIndex, termAt, termEndDay, termStartDay, weekday, yearOffset } from "./time";
import type { GameEvent, SkillKey } from "./types";

/** Sleep: close out today, then begin tomorrow. Returns events fired in the morning. */
export function endDay(tx: Tx): GameEvent[] {
  const { state } = tx;
  endOfDayAcademics(tx);
  endOfDayCareers(tx);

  // Sleep. A later night means less recovery; stress eats into it too.
  const c = state.character;
  const lateness = Math.max(0, state.save.hour - 23);
  const recovery = 62 + c.traits.resilience / 10 - c.stress / 6 - lateness * 8;
  c.energy = round1(clamp(c.energy + recovery, 0, 100));
  c.stress = round1(clamp(c.stress - 2.5 - c.traits.resilience / 50, 0, 100));
  c.wellbeing = round1(clamp(c.wellbeing + (55 - c.wellbeing) * 0.04 - (c.stress > 70 ? 1.5 : 0), 0, 100));
  c.locationKey = c.homeKey;

  state.save.day += 1;
  state.save.hour = DAY_START_HOUR;
  return startOfDay(tx);
}

function startOfDay(tx: Tx): GameEvent[] {
  const { state } = tx;
  const day = state.save.day;

  if (weekday(day) === 0) weeklyTick(tx);
  if (monthIndex(day) !== monthIndex(day - 1)) monthlyTick(tx);
  termTick(tx);
  if (yearOffset(day) === 0 && day > 0) yearTick(tx);
  if (daysUntilBirthday(state.character.birthDay, day) === 0) {
    addStory(tx, { category: "life", title: `Turned ${playerAge(state)}`, body: "Another year.", significance: 1 });
  }
  startOfDayCareers(tx);
  processApplications(tx);
  expireEvents(tx);
  const fired = triggerEvents(tx);
  checkAchievements(tx);
  checkGoals(tx);
  return fired;
}

function weeklyTick(tx: Tx) {
  simulateNpcWeek(tx);
  decayRelationships(tx);
  lendleTick(tx);
  // Club standing fades if you stop showing up.
  for (const m of activeClubs(tx.state)) {
    const last = Number(tx.state.character.flags[`club_${m.clubKey}_last`] ?? m.joinedDay);
    if (tx.state.save.day - last > 14) m.standing = round1(Math.max(0, m.standing - 4));
  }
  // Living with a roommate quietly builds familiarity.
  const theo = npcByKey(tx.state, "theo");
  const rel = theo ? relationshipFor(tx.state, theo.id) : undefined;
  if (theo && rel && rel.flags.livingTogether !== false && currentEducation(tx.state) && termAt(tx.state.save.day).termIndex !== null) {
    rel.closeness = round1(Math.min(60, rel.closeness + 0.8));
  }
}

function lendleTick(tx: Tx) {
  const { state } = tx;
  const jonah = npcByKey(state, "jonah");
  if (!jonah) return;
  if (state.character.flags.lendleRole === "cofounder" && !reached(jonah, "lendle_shutdown")) {
    gainSkill(tx, "business", 5);
    gainSkill(tx, "leadership", 3);
    adjustStat(tx, "stress", 2);
  }
  if (reached(jonah, "seed_round") && !state.character.flags.lendleSeedHandled) {
    state.character.flags.lendleSeedHandled = true;
    const invested = Number(state.character.flags.lendleInvestment ?? 0);
    if (invested > 0) {
      earn(tx, invested * 3, "investment", "Lendle seed round: early investor buyback");
      addStory(tx, { category: "finance", title: "Your bet on Lendle paid off", body: `Jonah bought back your early stake at three times what you put in.`, significance: 2, npcId: jonah.id });
    }
    if (state.character.flags.lendleRole === "cofounder") {
      addStory(tx, { category: "career", title: "Lendle raised a seed round", body: "The company you helped build has real funding. Your equity is suddenly worth something on paper.", significance: 2, npcId: jonah.id });
      state.character.flags.lendleEquity = true;
    }
  }
  if (reached(jonah, "lendle_shutdown") && !state.character.flags.lendleShutdownHandled && (state.character.flags.lendleRole || state.character.flags.lendleInvestment)) {
    state.character.flags.lendleShutdownHandled = true;
    addStory(tx, { category: "career", title: "Lendle shut down", body: state.character.flags.lendleInvestment ? "Your $500 went with it. The lessons didn't." : "Two years of nights and weekends. You learned more than any course taught you.", significance: 2, npcId: jonah.id });
    state.character.flags.lendleRole = "";
  }
}

function monthlyTick(tx: Tx) {
  const { state } = tx;
  const bg = BACKGROUND_BY_KEY[state.character.background];
  const student = !!currentEducation(state);
  if (bg?.monthlyAllowanceCents && !hasDegree(state)) earn(tx, bg.monthlyAllowanceCents, "allowance", "Monthly allowance from home");
  payBill(tx, ROOM_AND_PHONE_MONTHLY_CENTS, "bills", "Phone plan");
  if (student) {
    payBill(tx, LIVING_MONTHLY_CENTS, "living", "Groceries and essentials");
  } else {
    const rent = Number(state.character.flags.rentCents ?? 0);
    if (rent > 0) payBill(tx, rent, "rent", "Rent");
    payBill(tx, 380_00, "living", "Groceries, transport and essentials");
  }
  // Credit card: interest on balances, automatic minimum payment from checking.
  const credit = account(state, "credit");
  if (credit && credit.balanceCents < 0) {
    const interest = Math.round(-credit.balanceCents * CREDIT_MONTHLY_INTEREST);
    post(tx, "credit", -interest, "interest", "Card interest");
    const minimum = Math.min(-credit.balanceCents, Math.max(25_00, Math.round(-credit.balanceCents * 0.05)));
    const pay = Math.min(minimum, Math.max(0, cash(state)));
    if (pay > 0) {
      post(tx, "checking", -pay, "debt", "Card payment");
      post(tx, "credit", pay, "debt", "Card payment");
    }
  }
  const savings = account(state, "savings");
  if (savings && savings.balanceCents > 0) post(tx, "savings", Math.round(savings.balanceCents * SAVINGS_MONTHLY_INTEREST), "interest", "Savings interest");
  // Student loan: interest and repayments begin after graduation.
  const loan = account(state, "student_loan");
  const edu = state.education.find((e) => e.status === "graduated");
  if (loan && loan.balanceCents < 0 && edu?.endDay != null) {
    post(tx, "student_loan", -Math.round(-loan.balanceCents * LOAN_MONTHLY_INTEREST), "interest", "Student loan interest");
    if (state.save.day - edu.endDay >= LOAN_GRACE_DAYS) {
      const payment = Math.min(-loan.balanceCents, Math.max(150_00, Math.round(-loan.balanceCents / 120)));
      payBill(tx, payment, "debt", "Student loan repayment");
      post(tx, "student_loan", payment, "debt", "Student loan repayment");
      if (loan.balanceCents >= 0 && !state.character.flags.loanPaidOff) {
        state.character.flags.loanPaidOff = true;
        addStory(tx, { category: "finance", title: "Paid off your student loan", body: "The last payment cleared. Every dollar is yours now.", significance: 3 });
      }
    }
  }
}

function termTick(tx: Tx) {
  const { state } = tx;
  const edu = currentEducation(state);
  if (!edu) return;
  const day = state.save.day;
  const term = edu.termsCompleted;
  // Term starts: charge fees; auto-register a week in if the player never did.
  if (day === termStartDay(term)) {
    chargeTermFees(tx, term);
    if (enrollmentsForTerm(state, term).length === 0) {
      tx.changes.push({ kind: "academic", label: "Classes start this week. Register for courses", tone: "neutral" });
    }
  }
  if (day === termStartDay(term) + 6 && enrollmentsForTerm(state, term).length === 0) {
    for (const key of recommendedCourses(state)) state.enrollments.push(newEnrollment(tx, edu.id, key, term));
    tx.notes.push("Add/drop closed and you hadn't registered, so the registrar enrolled you in a standard course load.");
  }
  // The day after finals end: grades come out.
  if (day === termEndDay(term) + 1) {
    const result = gradeTerm(tx, term);
    if (!result) {
      // A term with no classes still counts as elapsed.
      edu.termsCompleted += 1;
    }
    const grad = graduationStatus(state);
    if (grad.eligible && edu.termsCompleted % 2 === 0) {
      graduate(tx);
      // Graduating early shouldn't leave an accepted offer waiting until the "normal" date.
      const soonest = state.save.day + 14 + ((7 - weekday(state.save.day + 14)) % 7);
      for (const c of state.careers) if (c.kind === "full_time" && c.status === "pending" && c.startDay > soonest) c.startDay = soonest;
      createEvent(tx, "graduation", {}, 3);
      createEvent(tx, "housing", {}, 7);
    } else if (edu.termsCompleted >= 8 && edu.termsCompleted % 2 === 0) {
      tx.notes.push(`You haven't met the graduation requirements yet: ${grad.missing.join("; ")}. Another term will get you there.`);
    }
  }
}

function yearTick(tx: Tx) {
  const { state } = tx;
  state.snapshots.push({
    id: tx.ctx.newId(),
    saveId: state.save.id,
    day: state.save.day,
    kind: "year_start",
    data: snapshotData(tx),
  });
  addStory(tx, { category: "life", title: "A new year begins", body: "Your annual recap is ready in My Life.", significance: 1 });
}

export function snapshotData(tx: Tx | { state: Tx["state"] }) {
  const { state } = tx;
  const skills: Record<string, number> = {};
  for (const s of state.skills) skills[s.skillKey] = skillLevel(state, s.skillKey);
  return {
    age: playerAge(state),
    netWorthCents: netWorth(state),
    checkingCents: cash(state),
    skills,
    friends: state.relationships.filter((r) => ["friend", "close_friend", "dating", "partner"].includes(r.status)).length,
    gpa: gpa(currentEducation(state) ?? state.education[0]),
    title: primaryCareer(state)?.title ?? (currentEducation(state) ? "Student" : "Between jobs"),
  };
}

// ── Autopilot ────────────────────────────────────────────────────────────────

export type Routine = "balanced" | "focused" | "social" | "rest";

export const ROUTINES: { key: Routine; label: string; description: string }[] = [
  { key: "balanced", label: "Balanced", description: "Classes or work, steady study, some time with friends and the gym." },
  { key: "focused", label: "Focused", description: "Maximum study or work output. Friendships and wellbeing will slip." },
  { key: "social", label: "Social", description: "Show up to obligations, then spend the rest with people." },
  { key: "rest", label: "Recharge", description: "Do the minimum and recover. Good after a hard stretch." },
];

const STUDY_SESSIONS: Record<Routine, number> = { focused: 2.5, balanced: 1.5, social: 1, rest: 0.5 };

/** Plays one day on autopilot using the same rules as manual play. */
export function autopilotDay(tx: Tx, routine: Routine) {
  const { state } = tx;
  const day = state.save.day;
  // Lectures
  if (routine !== "rest" || day % 2 === 0) {
    for (const { enrollment, course } of lecturesToday(state)) {
      state.save.hour = Math.max(state.save.hour, course.hour + 1.5);
      attendLecture(tx, enrollment);
      adjustStat(tx, "energy", -6);
    }
  }
  // Work
  for (const c of activeCareers(state)) {
    const track = TRACK_BY_KEY[c.trackKey];
    if (!track) continue;
    if (isWorkday(c, day) && !workedToday(c, day)) {
      const focuses = track.focuses;
      const focus = focuses[day % focuses.length]!;
      doWork(tx, c, focus, routine === "focused" && day % 3 === 0);
      adjustStat(tx, "energy", -focus.energy * 0.6);
      state.save.hour += focus.hours;
    } else if (c.kind === "part_time" && [1, 3, 5].includes(weekday(day)) && routine !== "rest") {
      const focus = track.focuses[0]!;
      doWork(tx, c, focus, false);
      adjustStat(tx, "energy", -focus.energy * 0.6);
      state.save.hour += focus.hours;
    }
  }
  // Study
  const enrolled = activeEnrollments(state);
  if (enrolled.length && termAt(day).termIndex !== null) {
    const sessions = Math.floor(STUDY_SESSIONS[routine] + (STUDY_SESSIONS[routine] % 1 && day % 2 === 0 ? 1 : 0));
    for (let i = 0; i < sessions; i++) {
      const target = [...enrolled].sort((a, b) => a.assignmentProgress - b.assignmentProgress || a.mastery - b.mastery)[0]!;
      study(tx, target, 0.9);
      adjustStat(tx, "energy", -8);
      state.save.hour += 2;
    }
  }
  // Clubs
  for (const m of activeClubs(state)) {
    const club = CLUB_BY_KEY[m.clubKey];
    if (club && weekday(day) === club.day && termAt(day).termIndex !== null && routine !== "focused") attendMeeting(tx, club);
  }
  // People
  const socialChance = routine === "social" ? 1 : routine === "balanced" ? 0.45 : routine === "rest" ? 0.3 : 0.1;
  if (day % 10 < socialChance * 10) {
    const friends = state.npcs
      .map((n) => ({ n, rel: relationshipFor(state, n.id) }))
      .filter((x) => x.rel?.metDay != null && x.rel.status !== "strained" && npcLocation(x.n, day, 18) !== null)
      .sort((a, b) => (b.rel?.closeness ?? 0) - (a.rel?.closeness ?? 0));
    const pickIdx = friends.length ? day % Math.min(3, friends.length) : -1;
    const f = pickIdx >= 0 ? friends[pickIdx] : undefined;
    if (f) {
      adjustRelationship(tx, f.n, { closeness: routine === "social" ? 3 : 2, trust: 1 }, "Spent time together");
      adjustStat(tx, "wellbeing", 3);
      adjustStat(tx, "stress", -3);
    }
  }
  // Social weeks include nights out, where new people turn up.
  if (routine === "social" && [3, 4, 5].includes(weekday(day))) {
    for (const n of state.npcs) {
      if (npcLocation(n, day, 20) !== "the_lantern") continue;
      meet(tx, n, "the_lantern");
      adjustRelationship(tx, n, { closeness: 3 }, "A night out at The Lantern");
    }
    adjustStat(tx, "wellbeing", 3);
  }
  // Exercise and rest
  if ((routine === "balanced" && [1, 4].includes(weekday(day))) || (routine === "rest" && weekday(day) === 2) || (routine === "social" && weekday(day) === 6)) {
    gainSkill(tx, "fitness", 7);
    adjustStat(tx, "stress", -4);
  }
  if (routine === "rest") {
    adjustStat(tx, "stress", -5);
    adjustStat(tx, "wellbeing", 2);
  }
  if (routine === "focused") {
    adjustStat(tx, "wellbeing", -1.2);
    adjustStat(tx, "stress", 1.5);
  }
  state.save.hour = Math.min(24, Math.max(state.save.hour, 21));
}

export interface AutopilotSummary {
  days: number;
  stoppedFor: string | null;
}

export function runAutopilot(tx: Tx, routine: Routine, targetDay: number): AutopilotSummary {
  const { state } = tx;
  const start = state.save.day;
  tx.quiet = true;
  let stoppedFor: string | null = null;
  // If the current day is already under way, finish it with the routine first.
  autopilotDay(tx, routine);
  while (state.save.day < targetDay) {
    const fired = endDay(tx);
    const blocking = fired.find(blocksAutopilot) ?? state.events.find((e) => e.status === "pending" && blocksAutopilot(e));
    if (blocking) {
      stoppedFor = blocking.id;
      break;
    }
    if (state.save.day >= targetDay) break;
    autopilotDay(tx, routine);
  }
  tx.quiet = false;
  return { days: state.save.day - start, stoppedFor };
}

/** Next sensible stop for "skip ahead": end of this week, term or month. */
export function skipTarget(state: Tx["state"], span: "week" | "term"): number {
  const day = state.save.day;
  if (span === "week") return day + (7 - weekday(day));
  const t = termAt(day);
  if (t.termIndex !== null) return termEndDay(t.termIndex) + 1;
  // In breaks or after graduation: skip to the next term start, or four weeks.
  const edu = currentEducation(state);
  if (edu) {
    const next = termStartDay(edu.termsCompleted);
    if (next > day) return next;
  }
  return day + 28;
}

export const SKILL_KEYS: SkillKey[] = ["programming", "analysis", "writing", "communication", "leadership", "business", "creativity", "fitness"];

export { COURSE_BY_KEY, sendNpcMessage };
