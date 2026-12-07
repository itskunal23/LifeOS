import { CLUB_BY_KEY } from "@/content/clubs";
import { GOAL_BY_KEY, MAX_ACTIVE_GOALS } from "@/content/achievements";
import { MAJOR_BY_KEY } from "@/content/academics";
import { DIRECTION_BY_KEY } from "@/content/directions";
import { POSITION_BY_KEY, TRACK_BY_KEY } from "@/content/careers";
import { EVENT_BY_KEY } from "@/content/events";
import { rollLucky } from "@/content/lucky";
import { addMomentum } from "./momentum";
import { LOCATION_BY_KEY, travelCostCents, travelHours, ORG_BY_KEY } from "@/content/world";
import { actionAllowed, dayCap, FREE_LIMIT_REASON, FULL_ACCESS } from "./access";
import { findActivity } from "./activities";
import { applicationBlocked, apply, doWork, isWorkday, quitCareer, workedToday, workFocus } from "./careers";
import { endDay, runAutopilot, skipTarget, type Routine } from "./clock";
import { joinBlocked, joinClub, leaveClub, membership } from "./clubs";
import { declareMajor, lecturesToday, register, validateRegistration } from "./education";
import { canAfford, spend, transfer } from "./finance";
import { interact, interactionOptions, isPresent, messageOptions, sendMessage, type InteractionKey, type MessageIntent } from "./interactions";
import { playerPost } from "./npcs";
import { adjustRelationship } from "./relationships";
import {
  account,
  adjustStat,
  cash,
  currentEducation,
  deepClone,
  formatMoney,
  gpa,
  makeTx,
  npcById,
  relationshipFor,
  skillLevel,
  type Tx,
} from "./state";
import { checkAchievements, checkGoals } from "./story";
import { isLocationAvailable } from "./world";
import { FALL_FINALS, isWeekend, SPRING_FINALS, termAt, yearOffset } from "./time";
import type { Change, CharacterIdentity, EngineContext, GameState, SkillKey } from "./types";

export type ActionInput =
  | { type: "activity"; key: string; targetId?: string }
  | { type: "travel"; to: string }
  | { type: "interact"; npcId: string; interaction: InteractionKey }
  | { type: "message"; npcId: string; intent: MessageIntent }
  | { type: "choose"; eventId: string; choiceKey: string }
  | { type: "end_day" }
  | { type: "skip"; span: "week" | "term"; routine: Routine }
  | { type: "register"; courseKeys: string[] }
  | { type: "declare_major"; majorKey: string }
  | { type: "club"; clubKey: string; join: boolean }
  | { type: "apply"; positionKey: string }
  | { type: "work"; careerId: string; focus: string; overtime?: boolean }
  | { type: "personal_day"; careerId: string }
  | { type: "quit"; careerId: string }
  | { type: "transfer"; from: "checking" | "savings"; amountCents: number }
  | { type: "react"; postId: string }
  | { type: "share"; storyId: string }
  | { type: "goal"; goalKey: string; adopt: boolean }
  | { type: "read_messages"; npcId: string }
  | { type: "identity"; identity: CharacterIdentity }
  | { type: "direction"; direction: string };

export interface ActionResult {
  ok: true;
  headline: string;
  narrative: string[];
  line: { npcId: string; text: string } | null;
  changes: Change[];
  /** id of an event the player should look at next, if any */
  focusEventId: string | null;
  daysPassed: number;
}

export interface ActionFailure {
  ok: false;
  reasons: string[];
}

export type ActionOutcome = { state: GameState; result: ActionResult } | { state: GameState; result: ActionFailure };

const fail = (state: GameState, ...reasons: string[]): ActionOutcome => ({ state, result: { ok: false, reasons } });

/** Shared time/energy validation. */
function budget(state: GameState, hours: number, energy: number): string | null {
  if (state.save.hour + hours > 24) return "There isn't enough time left today. End the day to continue tomorrow.";
  if (energy > 0 && state.character.energy < energy) return "You're too tired for that. Rest, get a coffee, or end the day.";
  return null;
}

function spendTime(tx: Tx, hours: number, energy: number) {
  tx.state.save.hour = Math.min(24, Math.round((tx.state.save.hour + hours) * 4) / 4);
  if (energy !== 0) adjustStat(tx, "energy", -energy);
}

/**
 * The single authoritative entry point. Never mutates the input state: works on a clone
 * and returns it. The server persists the returned state only when result.ok is true.
 */
export function performAction(input: GameState, action: ActionInput, ctx: EngineContext): ActionOutcome {
  if (input.save.status !== "active") return fail(input, "This life has ended.");
  const access = ctx.access ?? FULL_ACCESS;
  if (!actionAllowed(input, access, action.type)) return fail(input, FREE_LIMIT_REASON);
  const state = deepClone(input);
  const tx = makeTx(state, ctx);
  const startDay = state.save.day;
  let headline = "";
  let line: ActionResult["line"] = null;
  let focusEventId: string | null = null;

  switch (action.type) {
    case "activity": {
      const found = findActivity(state, action.key, action.targetId);
      if (!found) return fail(input, "That isn't available here.");
      const { def, inst } = found;
      if (inst.blocked) return fail(input, inst.blocked);
      if (inst.costCents > 0 && !canAfford(tx, inst.costCents, true)) return fail(input, "You can't afford that.");
      const startHour = state.save.hour;
      tx.notes.push(def.resolve(tx, action.targetId));
      // Resolvers may move the clock (e.g. waiting for a lecture to start); add duration on top.
      state.save.hour = Math.max(state.save.hour, startHour);
      spendTime(tx, inst.hours, Math.max(0, inst.energy));
      headline = inst.label;
      addMomentum(tx);
      const lucky = rollLucky(tx);
      if (lucky) {
        // A "story" change makes the result a card, not a toast: a surprise deserves a moment.
        headline = lucky.jackpot ? "Jackpot!" : lucky.tone === "positive" ? "Lucky break!" : "Of all the luck";
        tx.notes.push(lucky.text);
        tx.changes.push({ kind: "story", label: lucky.tone === "positive" ? "Lucky break" : "Bad luck", tone: lucky.tone });
      }
      break;
    }
    case "travel": {
      const dest = LOCATION_BY_KEY[action.to];
      if (!dest) return fail(input, "Unknown place.");
      if (dest.key === state.character.locationKey) return fail(input, "You're already here.");
      const why = isLocationAvailable(state, dest.key);
      if (why) return fail(input, why);
      const hours = travelHours(state.character.locationKey, dest.key);
      const cost = travelCostCents(state.character.locationKey, dest.key);
      const b = budget(state, hours, 0);
      if (b) return fail(input, b);
      if (state.save.hour + hours < dest.open[0] || state.save.hour + hours >= dest.open[1]) return fail(input, `${dest.name} is closed at this hour (open ${dest.open[0]}:00–${dest.open[1] === 24 ? "midnight" : `${dest.open[1]}:00`}).`);
      if (cost > 0 && !spend(tx, cost, "transport", "Bus fare")) return fail(input, "You can't afford the bus fare.");
      spendTime(tx, hours, 0);
      state.character.locationKey = dest.key;
      headline = `Went to ${dest.name}`;
      break;
    }
    case "interact": {
      const npc = npcById(state, action.npcId);
      if (!npc) return fail(input, "They're not someone you know.");
      if (!isPresent(state, npc)) return fail(input, `${npc.firstName} isn't here right now.`);
      const opt = interactionOptions(state, npc).find((o) => o.key === action.interaction);
      if (!opt) return fail(input, "That isn't possible right now.");
      if (opt.blocked) return fail(input, opt.blocked);
      const out = interact(tx, npc, action.interaction);
      spendTime(tx, opt.hours, opt.energy);
      tx.notes.push(out.text);
      if (out.line) line = { npcId: npc.id, text: out.line };
      headline = `${opt.label}, ${npc.firstName}`;
      addMomentum(tx);
      break;
    }
    case "message": {
      const npc = npcById(state, action.npcId);
      if (!npc) return fail(input, "Unknown contact.");
      const opt = messageOptions(state, npc).find((o) => o.intent === action.intent);
      if (!opt) return fail(input, "You haven't met them yet.");
      if (opt.blocked) return fail(input, opt.blocked);
      const b = budget(state, 0.25, 0);
      if (b) return fail(input, b);
      spendTime(tx, 0.25, 0);
      tx.notes.push(sendMessage(tx, npc, action.intent));
      headline = `Messaged ${npc.firstName}`;
      break;
    }
    case "choose": {
      const ev = state.events.find((e) => e.id === action.eventId);
      if (!ev || ev.status !== "pending") return fail(input, "That's no longer waiting on you.");
      const def = EVENT_BY_KEY[ev.eventKey];
      const choice = def?.choices.find((c) => c.key === action.choiceKey);
      if (!def || !choice) return fail(input, "Unknown choice.");
      const why = choice.unavailable?.(state, ev);
      if (why) return fail(input, why);
      const preview = choice.preview(state, ev);
      const b = budget(state, preview.hours ?? 0, preview.energy ?? 0);
      if (b) return fail(input, b);
      if (preview.costCents && !canAfford(tx, preview.costCents, true)) return fail(input, "You can't afford that.");
      ev.status = "resolved";
      ev.choiceKey = choice.key;
      ev.resolvedDay = state.save.day;
      ev.outcome = choice.resolve(tx, ev);
      tx.notes.unshift(ev.outcome);
      headline = def.title(state, ev);
      break;
    }
    case "identity": {
      // Identity is profile and story only: changing it never touches the simulation.
      state.character.identity = action.identity;
      headline = "Profile updated";
      break;
    }
    case "direction": {
      // An aspiration, not a commitment: no time passes, and a declared major is never changed.
      const d = DIRECTION_BY_KEY[action.direction];
      if (!d) return fail(input, "Unknown career direction.");
      if (state.character.flags.careerDirection === d.key) return fail(input, "That's already your direction.");
      state.character.flags.careerDirection = d.key;
      if (!currentEducation(state)?.majorKey) state.character.flags.intendedMajor = d.major ?? "";
      headline = `New direction: ${d.name}`;
      tx.notes.push(d.playable ? "You can feel your plans shifting. New opportunities will start to show up." : `You can feel your plans shifting. ${d.note ?? ""}`.trim());
      break;
    }
    case "end_day": {
      // How the day went, said before the night moves the clock on; then what tomorrow holds.
      const report = dayReport(state);
      const before = summaryNumbers(state);
      const fired = endDay(tx);
      tx.changes.push(...diffSummary(before, summaryNumbers(state)).filter((c) => c.kind !== "money"));
      tx.notes.push(...report.lines, ...skipRecap(state, startDay, fired[0]?.id ?? null));
      headline = report.headline;
      focusEventId = fired[0]?.id ?? null;
      break;
    }
    case "skip": {
      const target = Math.min(skipTarget(state, action.span), dayCap(access));
      if (target <= state.save.day) return fail(input, "Nothing to skip to.");
      const blocking = state.events.find((e) => e.status === "pending" && ["major", "life"].includes(EVENT_BY_KEY[e.eventKey]?.importance ?? ""));
      if (blocking) return fail(input, "Something needs your decision before you skip ahead.");
      const before = summaryNumbers(state);
      const out = runAutopilot(tx, action.routine, target);
      tx.changes.push(...diffSummary(before, summaryNumbers(state)));
      tx.notes.push(...skipRecap(state, startDay, out.stoppedFor));
      headline = out.stoppedFor ? `Skipped ${out.days} day${out.days === 1 ? "" : "s"}. Something needs you` : `Skipped ${out.days} days`;
      focusEventId = out.stoppedFor;
      break;
    }
    case "register": {
      const errors = validateRegistration(state, action.courseKeys);
      if (errors.length) return fail(input, ...errors);
      register(tx, action.courseKeys);
      headline = "Courses registered";
      break;
    }
    case "declare_major": {
      const edu = currentEducation(state);
      if (!edu) return fail(input, "You're not enrolled.");
      if (!MAJOR_BY_KEY[action.majorKey]) return fail(input, "Unknown major.");
      if (edu.majorKey === action.majorKey) return fail(input, "That's already your major.");
      if (edu.termsCompleted >= 6 && edu.majorKey) return fail(input, "It's too late in your degree to switch majors.");
      declareMajor(tx, action.majorKey);
      for (const ev of state.events) if (ev.eventKey === "declare_major" && ev.status === "pending") {
        ev.status = "resolved";
        ev.choiceKey = action.majorKey;
        ev.resolvedDay = state.save.day;
      }
      headline = `Major: ${MAJOR_BY_KEY[action.majorKey]!.name}`;
      break;
    }
    case "club": {
      const club = CLUB_BY_KEY[action.clubKey];
      if (!club) return fail(input, "Unknown club.");
      if (action.join) {
        const why = joinBlocked(state, club);
        if (why) return fail(input, why);
        joinClub(tx, club);
        headline = `Joined ${club.name}`;
      } else {
        if (!membership(state, club.key)) return fail(input, "You're not a member.");
        leaveClub(tx, club.key);
        headline = `Left ${club.name}`;
      }
      break;
    }
    case "apply": {
      const pos = POSITION_BY_KEY[action.positionKey];
      if (!pos) return fail(input, "Unknown position.");
      const why = applicationBlocked(state, pos);
      if (why) return fail(input, why);
      const b = budget(state, 1, 4);
      if (b) return fail(input, b);
      apply(tx, pos);
      spendTime(tx, 1, 4);
      headline = `Applied to ${ORG_BY_KEY[pos.orgKey]?.name}`;
      tx.notes.push(pos.kind === "part_time" ? "They'll get back to you in a day or two." : "Applications take about a week to hear back.");
      break;
    }
    case "work": {
      const c = state.careers.find((x) => x.id === action.careerId && x.status === "active");
      if (!c) return fail(input, "You don't have that job.");
      const focus = workFocus(c, action.focus);
      if (!focus) return fail(input, "Unknown kind of work.");
      const track = TRACK_BY_KEY[c.trackKey]!;
      const shiftBased = c.kind === "part_time";
      if (!shiftBased) {
        if (!isWorkday(c, state.save.day)) return fail(input, "It's the weekend.");
        if (workedToday(c, state.save.day)) return fail(input, "You've already put in a full day.");
        if (state.save.hour > 10) return fail(input, "It's too late to start a full workday. Be in by 10am.");
      } else {
        if (state.save.hour > 18) return fail(input, "Shifts end by 10pm. Too late to start one.");
        if (c.metrics.lastWorkDay === state.save.day) return fail(input, "One shift a day is plenty.");
      }
      const overtime = !!action.overtime && !shiftBased;
      const hours = focus.hours + (overtime ? 3 : 0);
      const orgLoc = ORG_BY_KEY[c.orgKey]?.locationKey ?? state.character.locationKey;
      const travel = travelHours(state.character.locationKey, orgLoc);
      const energy = focus.energy + (overtime ? 10 : 0);
      const b = budget(state, hours + travel, Math.min(energy, 20));
      if (b) return fail(input, b);
      spendTime(tx, travel, 0);
      state.character.locationKey = orgLoc;
      tx.notes.push(doWork(tx, c, focus, overtime));
      spendTime(tx, hours, energy);
      addMomentum(tx);
      headline = shiftBased ? `${track.focuses[0]!.label} at ${ORG_BY_KEY[c.orgKey]?.name}` : `${focus.label}${overtime ? " (late night)" : ""}`;
      break;
    }
    case "personal_day": {
      const c = state.careers.find((x) => x.id === action.careerId && x.status === "active");
      if (!c || c.kind === "part_time") return fail(input, "No workday to take off.");
      if (isWeekend(state.save.day)) return fail(input, "It's already the weekend.");
      const used = Number(c.metrics.ptoUsed ?? 0);
      if (used >= 20) return fail(input, "You've used all your personal days this year.");
      c.metrics.ptoDay = state.save.day;
      c.metrics.ptoUsed = used + 1;
      adjustStat(tx, "stress", -6);
      headline = "Took a personal day";
      tx.notes.push(`Work knows you're off today. ${19 - used} personal days left this year.`);
      break;
    }
    case "quit": {
      const c = state.careers.find((x) => x.id === action.careerId && (x.status === "active" || x.status === "pending"));
      if (!c) return fail(input, "You don't have that job.");
      quitCareer(tx, c);
      headline = `Left ${ORG_BY_KEY[c.orgKey]?.name}`;
      break;
    }
    case "transfer": {
      const amount = Math.round(action.amountCents);
      if (!Number.isFinite(amount) || amount <= 0) return fail(input, "Enter an amount above zero.");
      const from = account(state, action.from);
      if (!from || from.balanceCents < amount) return fail(input, "Not enough money in that account.");
      const to = action.from === "checking" ? "savings" : "checking";
      transfer(tx, action.from, to, amount, action.from === "checking" ? "Moved to savings" : "Moved to checking");
      headline = `Moved ${formatMoney(amount)} to ${to}`;
      break;
    }
    case "react": {
      const post = state.posts.find((p) => p.id === action.postId);
      if (!post || !post.authorNpcId) return fail(input, "That post isn't available.");
      if (state.reactions.some((r) => r.postId === post.id && r.reactorNpcId === null)) return fail(input, "You've already reacted.");
      state.reactions.push({ id: ctx.newId(), saveId: state.save.id, postId: post.id, reactorNpcId: null, kind: "applaud", day: state.save.day });
      const author = npcById(state, post.authorNpcId);
      if (author && relationshipFor(state, author.id)?.metDay != null) adjustRelationship(tx, author, { closeness: 1 }, "Reacted to their post");
      headline = "Reacted";
      break;
    }
    case "share": {
      const entry = state.story.find((s) => s.id === action.storyId);
      if (!entry || entry.significance < 2) return fail(input, "That can't be shared.");
      if (state.character.flags[`shared_${entry.id}`]) return fail(input, "You already shared this.");
      state.character.flags[`shared_${entry.id}`] = true;
      const post = playerPost(tx, "milestone", `${entry.title}. ${entry.body}`);
      const reactors = state.reactions.filter((r) => r.postId === post.id);
      for (const r of reactors) {
        const n = r.reactorNpcId ? npcById(state, r.reactorNpcId) : undefined;
        if (n) adjustRelationship(tx, n, { closeness: 1 }, "Celebrated your news");
      }
      headline = "Shared on Connect";
      tx.notes.push(reactors.length ? `${reactors.length} ${reactors.length === 1 ? "person" : "people"} reacted.` : "Posted.");
      break;
    }
    case "goal": {
      const def = GOAL_BY_KEY[action.goalKey];
      if (!def) return fail(input, "Unknown goal.");
      const existing = state.goals.find((g) => g.goalKey === def.key && g.status === "active");
      if (action.adopt) {
        if (existing) return fail(input, "That's already one of your goals.");
        if (state.goals.filter((g) => g.status === "active").length >= MAX_ACTIVE_GOALS) return fail(input, `Focus on at most ${MAX_ACTIVE_GOALS} goals at once.`);
        if (def.check(state)) return fail(input, "You've already achieved this.");
        state.goals.push({ id: ctx.newId(), saveId: state.save.id, goalKey: def.key, status: "active", createdDay: state.save.day, completedDay: null });
        headline = `New goal: ${def.name}`;
      } else {
        if (!existing) return fail(input, "That isn't an active goal.");
        existing.status = "abandoned";
        headline = `Dropped goal: ${def.name}`;
      }
      break;
    }
    case "read_messages": {
      for (const m of state.messages) if (m.npcId === action.npcId && !m.read) m.read = true;
      headline = "";
      break;
    }
  }

  checkAchievements(tx);
  checkGoals(tx);
  return {
    state,
    result: {
      ok: true,
      headline,
      narrative: tx.notes.filter(Boolean),
      line,
      changes: tx.changes,
      focusEventId,
      daysPassed: state.save.day - startDay,
    },
  };
}

// ── Summaries for skip-ahead feedback ────────────────────────────────────────

/**
 * What happened while you weren't watching, then one reason to keep going. Autopilot runs
 * quietly, so without this a skipped week reads as a blank.
 */
/** One line on the day that's ending: did you show up for what was on? */
/** How the day just ended went, for the end of the night: classes, money, and its best moment. */
function dayReport(state: GameState): { lines: string[]; headline: string } {
  const lines: string[] = [];
  const today = state.save.day;
  const lectures = lecturesToday(state);
  const went = lectures.filter((l) => l.enrollment.lastAttendedDay === today).length;
  if (lectures.length) {
    const n = lectures.length === 1 ? "your class" : `all ${lectures.length} classes`;
    lines.push(went === lectures.length ? `You made it to ${n}.` : went === 0 ? `You missed ${n}.` : `You made ${went} of ${lectures.length} classes.`);
  }
  const moves = state.transactions.filter((t) => t.day === today && t.category !== "opening");
  const earned = moves.filter((t) => t.amountCents > 0).reduce((a, t) => a + t.amountCents, 0);
  const spent = moves.filter((t) => t.amountCents < 0).reduce((a, t) => a + Math.abs(t.amountCents), 0);
  const dollars = (c: number) => `$${Math.round(c / 100).toLocaleString("en-US")}`;
  if (earned >= 100 && spent >= 100) lines.push(`You earned ${dollars(earned)} and spent ${dollars(spent)}.`);
  else if (earned >= 100) lines.push(`You earned ${dollars(earned)}.`);
  else if (spent >= 100) lines.push(`You spent ${dollars(spent)}.`);
  // Ties go to the latest: the most recent big thing is the one the player remembers.
  const best = state.story.filter((e) => e.day === today).reverse().sort((a, b) => b.significance - a.significance)[0];
  if (best && best.significance >= 2) lines.push(`Best moment: ${best.title}.`);
  const headline = best && best.significance >= 2 ? "A day to remember" : lectures.length && went === 0 ? "A day off, sort of" : "A new day";
  return { lines, headline };
}

function skipRecap(state: GameState, startDay: number, stoppedFor: string | null): string[] {
  const out: string[] = [];
  const story = state.story.filter((e) => e.day > startDay && e.significance >= 2).slice(-2);
  for (const e of story) out.push(`${e.title}.`);
  const lapsed = state.events.filter((e) => e.status === "expired" && e.resolvedDay !== null && e.resolvedDay > startDay && e.outcome);
  // Small events don't stop a skip; they settle themselves. Say which, so the story isn't lost.
  const titles = lapsed.map((e) => EVENT_BY_KEY[e.eventKey]?.title(state, e)).filter(Boolean);
  if (titles.length === 1) out.push(`While you were busy: ${titles[0]}. It settled itself.`);
  else if (titles.length > 1) out.push(`While you were busy: ${titles.slice(0, 2).join(", ")}${titles.length > 2 ? ` and ${titles.length - 2} more` : ""}. They settled themselves.`);
  if (stoppedFor) return out;
  // The hook: what's waiting, or what's coming.
  const waiting = state.events.filter((e) => e.status === "pending");
  const t = termAt(state.save.day);
  if (waiting.length) {
    const def = EVENT_BY_KEY[waiting[0]!.eventKey];
    out.push(`Waiting on you: ${def ? def.title(state, waiting[0]!) : "a decision"}.`);
  } else if (t.termIndex !== null && t.phase === "classes") {
    const days = (t.season === "fall" ? FALL_FINALS : SPRING_FINALS) - yearOffset(state.save.day);
    if (days <= 21) out.push(`Finals start in ${days} day${days === 1 ? "" : "s"}.`);
  }
  return out;
}

interface Numbers {
  money: number;
  skills: Record<string, number>;
  gpa: number | null;
  friends: number;
}

function summaryNumbers(state: GameState): Numbers {
  const skills: Record<string, number> = {};
  for (const s of state.skills) skills[s.skillKey] = skillLevel(state, s.skillKey as SkillKey);
  return {
    money: cash(state) + (account(state, "savings")?.balanceCents ?? 0),
    skills,
    gpa: gpa(currentEducation(state)),
    friends: state.relationships.filter((r) => ["friend", "close_friend", "dating", "partner"].includes(r.status)).length,
  };
}

function diffSummary(a: Numbers, b: Numbers): Change[] {
  const out: Change[] = [];
  const dm = b.money - a.money;
  if (dm !== 0) out.push({ kind: "money", label: "Money", delta: dm, tone: dm > 0 ? "positive" : "negative" });
  for (const [k, v] of Object.entries(b.skills)) {
    const d = v - (a.skills[k] ?? 0);
    if (d >= 1) out.push({ kind: "skill", label: k[0]!.toUpperCase() + k.slice(1), delta: d, tone: "positive" });
  }
  if (b.friends !== a.friends) out.push({ kind: "relationship", label: "Friends", delta: b.friends - a.friends, tone: b.friends > a.friends ? "positive" : "negative" });
  return out;
}

