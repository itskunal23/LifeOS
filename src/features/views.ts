// View models: pure functions turning engine state into serializable screen data.
// Server components call these; client components only render them.
import { ACHIEVEMENT_BY_KEY, GOAL_BY_KEY, GOALS, MAX_ACTIVE_GOALS } from "@/content/achievements";
import { COURSE_BY_KEY, GRADUATION_CREDITS, MAJORS, MAJOR_BY_KEY } from "@/content/academics";
import { POSITIONS, TRACK_BY_KEY } from "@/content/careers";
import { CLUBS, CLUB_BY_KEY, MAX_ACTIVE_CLUBS } from "@/content/clubs";
import { DIRECTIONS, DIRECTION_BY_KEY } from "@/content/directions";
import { FORTUNE_BY_KEY } from "@/content/fortunes";
import { NPC_BY_KEY } from "@/content/npcs";
import { BACKGROUND_BY_KEY, INTEREST_BY_KEY, SKILLS, TRAITS } from "@/content/skills";
import { CITY, LOCATION_BY_KEY, ORG_BY_KEY, travelCostCents, travelHours } from "@/content/world";
import { universityOf } from "@/content/universities";
import { activitiesAt, type ActivityInstance } from "@/game-engine/activities";
import { applicationBlocked, engagementClient, isWorkday, positionView, promotionOutlook, workedToday } from "@/game-engine/careers";
import { ROUTINES } from "@/game-engine/clock";
import { activeClubs, isOfficer, joinBlocked, membership } from "@/game-engine/clubs";
import { courseOptions, graduationStatus, lecturesToday, recommendedCourses, registrationTerm, studentYear } from "@/game-engine/education";
import { eventView, momentsFound, pendingEvents, type EventView } from "@/game-engine/events";
import { interactionOptions, messageOptions, type InteractionOption } from "@/game-engine/interactions";
import { npcLocation } from "@/game-engine/npcs";
import { STATUS_LABEL } from "@/game-engine/relationships";
import {
  account,
  activeCareers,
  activeEnrollments,
  cash,
  currentEducation,
  gpa,
  hasDegree,
  hasMet,
  latestEducation,
  netWorth,
  playerAge,
  primaryCareer,
  relationshipFor,
  skillLevel,
  skillXp,
  xpForLevel,
} from "@/game-engine/state";
import { formatDate, formatHour, termAt, weekdayName, nextAssignmentDueDay, ageOn, calendarYear, YEAR_DAYS, FALL_START, FALL_FINALS, FALL_END, SPRING_START, SPRING_FINALS, SPRING_END } from "@/game-engine/time";
import { visibleLocations } from "@/game-engine/world";
import { sheetHref } from "@/lib/sheets";
import type { GameState, Npc } from "@/game-engine/types";

// ── Shared header ────────────────────────────────────────────────────────────

export interface HeaderView {
  saveId: string;
  name: string;
  firstName: string;
  age: number;
  dateLabel: string;
  yearLabel: string;
  timeLabel: string;
  hour: number;
  location: { key: string; name: string };
  status: string;
  season: string;
  energy: number;
  wellbeing: number;
  stress: number;
  cashCents: number;
  pendingCount: number;
  unreadCount: number;
}

export function statusLine(s: GameState): string {
  const job = primaryCareer(s);
  const edu = currentEducation(s);
  if (job && job.kind === "full_time") return `${job.title} at ${ORG_BY_KEY[job.orgKey]?.name}`;
  if (edu) {
    const major = edu.majorKey ? MAJOR_BY_KEY[edu.majorKey]?.name : null;
    const yearName = ["First-year", "Second-year", "Third-year", "Final-year"][Math.min(3, studentYear(edu) - 1)] ?? "Student";
    const base = `${yearName} at ${universityOf(s).shortName}${major ? `, ${major}` : ", undeclared"}`;
    return job ? `${base}, ${job.title}` : base;
  }
  if (hasDegree(s)) return job ? `${job.title} at ${ORG_BY_KEY[job.orgKey]?.name}` : "Graduate, looking for work";
  return "Between chapters";
}

export function headerView(s: GameState): HeaderView {
  const loc = LOCATION_BY_KEY[s.character.locationKey];
  return {
    saveId: s.save.id,
    name: `${s.character.firstName} ${s.character.lastName}`,
    firstName: s.character.firstName,
    age: playerAge(s),
    dateLabel: `${weekdayName(s.save.day)}, ${formatDate(s.save.day)}`,
    yearLabel: String(calendarYear(s.save.day)),
    timeLabel: formatHour(s.save.hour),
    hour: s.save.hour,
    location: { key: s.character.locationKey, name: loc?.name ?? s.character.locationKey },
    status: statusLine(s),
    season: termAt(s.save.day).label,
    energy: Math.round(s.character.energy),
    wellbeing: Math.round(s.character.wellbeing),
    stress: Math.round(s.character.stress),
    cashCents: cash(s),
    pendingCount: pendingEvents(s).length,
    unreadCount: s.messages.filter((m) => !m.read && !m.fromPlayer).length,
  };
}

// ── People ───────────────────────────────────────────────────────────────────

export interface PersonChip {
  id: string;
  key: string;
  name: string;
  fullName: string;
  initials: string;
  met: boolean;
  status: string | null;
  closeness: number;
  occupation: string;
  roles: string[];
}

export function personChip(s: GameState, n: Npc): PersonChip {
  const rel = relationshipFor(s, n.id);
  const met = hasMet(s, n.id);
  return {
    id: n.id,
    key: n.npcKey,
    name: met ? n.firstName : "Someone new",
    fullName: met ? `${n.firstName} ${n.lastName}` : "Someone you haven't met",
    initials: met ? `${n.firstName[0]}${n.lastName[0]}` : "?",
    met,
    status: met && rel ? (rel.roles.includes("roommate") && rel.status === "acquaintance" ? "Roommate" : STATUS_LABEL[rel.status]) : null,
    closeness: Math.round(rel?.closeness ?? 0),
    occupation: met ? n.occupation : NPC_BY_KEY[n.npcKey]?.occupation.split(" (")[0] ?? "",
    roles: rel?.roles ?? [],
  };
}

export interface PresentPerson extends PersonChip {
  options: InteractionOption[];
}

export function peopleHere(s: GameState): PresentPerson[] {
  return s.npcs
    .filter((n) => npcLocation(n, s.save.day, s.save.hour) === s.character.locationKey)
    .map((n) => ({ ...personChip(s, n), options: interactionOptions(s, n) }));
}

// ── Today ────────────────────────────────────────────────────────────────────

export interface AgendaItem {
  id: string;
  time: string;
  hour: number;
  title: string;
  where: string;
  whereKey: string;
  state: "done" | "now" | "upcoming" | "missed";
  action?: { type: "activity"; key: string; targetId?: string } | { type: "work"; careerId: string } | null;
}

export interface AttentionItem {
  id: string;
  tone: "neutral" | "caution" | "negative" | "positive";
  title: string;
  detail: string;
  href?: string;
}

export interface Objective {
  title: string;
  detail: string;
  /** Checkpoints toward it. The first is already ticked, so the bar never starts at zero. */
  steps?: { label: string; done: boolean }[];
}

export function objective(s: GameState): Objective {
  const edu = currentEducation(s);
  const job = primaryCareer(s);
  const t = termAt(s.save.day);
  if (job?.kind === "full_time") {
    const o = promotionOutlook(s, job);
    return o.next
      ? { title: `Work toward ${o.next}`, detail: o.missing.length ? `Still needed: ${o.missing.join(", ")}.` : "You're eligible. It'll be decided at your next review." }
      : { title: `Do great work at ${ORG_BY_KEY[job.orgKey]?.name}`, detail: "Your reviews come every quarter." };
  }
  if (job?.kind === "internship" && job.status === "active") return { title: "Earn a return offer", detail: `Strong interns at ${ORG_BY_KEY[job.orgKey]?.name} are asked back. Performance ${Math.round(job.performance)}/100. Aim for 66+.` };
  if (edu) {
    if (edu.termsCompleted === 0) {
      const enrolled = activeEnrollments(s);
      return {
        title: "Get through your first term",
        detail: "Go to lectures, keep up with coursework, and find your people.",
        steps: [
          { label: "Move in", done: true },
          { label: "Go to a lecture", done: enrolled.some((e) => e.sessionsAttended > 0) },
          { label: "Start your coursework", done: enrolled.some((e) => e.assignmentProgress > 0 || e.assignmentScores.length > 0) },
          { label: "Make a friend", done: s.relationships.some((r) => r.metDay != null && r.closeness >= 35) },
          { label: "Sit your finals", done: enrolled.some((e) => e.examScore !== null) },
        ],
      };
    }
    if (!edu.majorKey && edu.termsCompleted >= 2) return { title: "Declare a major", detail: "It decides which courses you need to graduate." };
    if (t.season === "spring" && (t.week ?? 99) <= 10 && !s.careers.some((c) => c.kind === "internship" && c.status === "pending"))
      return { title: "Line up a summer internship", detail: "Applications are open until week 11 of spring term." };
    if (edu.termsCompleted >= 6) {
      const g = graduationStatus(s);
      const hasOffer = s.careers.some((c) => c.kind === "full_time" && c.status === "pending");
      return { title: hasOffer ? "Finish strong and graduate" : "Graduate with a job lined up", detail: g.missing.length ? `For your degree: ${g.missing.join("; ")}.` : "You're on track to graduate." };
    }
    return { title: "Build toward your degree", detail: `${edu.creditsEarned} of ${GRADUATION_CREDITS} credits so far.` };
  }
  if (hasDegree(s)) return { title: "Find your first full-time role", detail: "Graduate roles are open in Career." };
  return { title: "Decide what's next", detail: "" };
}

export function agenda(s: GameState): AgendaItem[] {
  const items: AgendaItem[] = [];
  for (const { enrollment, course } of lecturesToday(s)) {
    const attended = enrollment.lastAttendedDay === s.save.day;
    const missed = !attended && s.save.hour > course.hour + 0.25;
    items.push({
      id: `lec-${enrollment.id}`,
      time: formatHour(course.hour),
      hour: course.hour,
      title: `${course.code}, ${course.title}`,
      where: "The Quad",
      whereKey: "quad",
      state: attended ? "done" : missed ? "missed" : s.save.hour >= course.hour - 1 ? "now" : "upcoming",
      action: attended || missed ? null : { type: "activity", key: "lecture", targetId: enrollment.id },
    });
  }
  const t = termAt(s.save.day);
  for (const m of activeClubs(s)) {
    const club = CLUB_BY_KEY[m.clubKey];
    if (!club || club.day !== ((s.save.day % 7) + 7) % 7 || t.termIndex === null) continue;
    const went = s.character.flags[`club_${club.key}_last`] === s.save.day;
    const missed = !went && s.save.hour > club.hour + 0.5;
    items.push({
      id: `club-${club.key}`,
      time: formatHour(club.hour),
      hour: club.hour,
      title: club.name,
      where: LOCATION_BY_KEY[club.locationKey]?.name ?? "",
      whereKey: club.locationKey,
      state: went ? "done" : missed ? "missed" : s.save.hour >= club.hour - 1 ? "now" : "upcoming",
      action: went || missed ? null : { type: "activity", key: "club_meeting", targetId: club.key },
    });
  }
  for (const c of activeCareers(s)) {
    if (!isWorkday(c, s.save.day)) continue;
    const done = workedToday(c, s.save.day);
    const late = !done && s.save.hour > 10;
    items.push({
      id: `work-${c.id}`,
      time: "9am",
      hour: 9,
      title: `Work, ${c.title}`,
      where: ORG_BY_KEY[c.orgKey]?.name ?? "",
      whereKey: ORG_BY_KEY[c.orgKey]?.locationKey ?? "",
      state: done ? "done" : late ? "missed" : "now",
      action: done || late ? null : { type: "work", careerId: c.id },
    });
  }
  return items.sort((a, b) => a.hour - b.hour);
}

export function attention(s: GameState): AttentionItem[] {
  const out: AttentionItem[] = [];
  const reg = registrationTerm(s);
  if (reg !== null) {
    const registered = s.enrollments.some((e) => e.termIndex === reg && e.status === "active");
    out.push({ id: "reg", tone: registered ? "neutral" : "caution", title: registered ? "Add/drop is open" : "Register for next term", detail: registered ? "You can still change your courses this week." : "Choose your courses before term starts.", href: sheetHref(s.save.id, "work", {}, "education") });
  }
  const due = nextAssignmentDueDay(s.save.day);
  const enrolled = activeEnrollments(s);
  if (due !== null && enrolled.length && termAt(s.save.day).phase === "classes") {
    const days = due - s.save.day;
    const behind = enrolled.filter((e) => e.assignmentProgress < 100);
    if (behind.length && days <= 5) {
      out.push({
        id: "due",
        tone: days <= 1 ? "negative" : "caution",
        title: days === 0 ? "Coursework due today" : `Coursework due ${days === 1 ? "tomorrow" : `in ${days} days`}`,
        detail: behind.map((e) => `${COURSE_BY_KEY[e.courseKey]?.code} ${Math.round(e.assignmentProgress)}%`).join(", "),
        href: sheetHref(s.save.id, "places", { at: "penhallow_library" }),
      });
    }
  }
  const t = termAt(s.save.day);
  if (t.phase === "finals") out.push({ id: "finals", tone: "caution", title: "Finals week", detail: "Exams are graded on your understanding of each course. Study now counts double.", href: sheetHref(s.save.id, "work", {}, "education") });
  const updates = s.applications.filter((a) => a.status === "rejected" && s.save.day - a.nextStepDay <= 3);
  for (const a of updates) {
    const pos = POSITIONS.find((p) => p.key === a.positionKey);
    out.push({ id: `app-${a.id}`, tone: "neutral", title: `${ORG_BY_KEY[pos?.orgKey ?? ""]?.name}: not this time`, detail: a.note ?? "", href: sheetHref(s.save.id, "work", {}, "applications") });
  }
  if (s.character.energy < 25) out.push({ id: "energy", tone: "caution", title: "You're running low", detail: "Rest, get a coffee, or call it a day." });
  if (s.character.stress >= 70) out.push({ id: "stress", tone: "negative", title: "Stress is high", detail: "Exercise, time with friends or a lighter week will bring it down. Exams and reviews suffer under stress." });
  const credit = account(s, "credit");
  if (credit && credit.balanceCents < 0) out.push({ id: "credit", tone: "caution", title: "Card balance", detail: `You owe ${fmt(-credit.balanceCents)} on your card. Interest is charged monthly.`, href: sheetHref(s.save.id, "life", {}, "money") });
  if (s.character.flags.probation) out.push({ id: "probation", tone: "negative", title: "Academic probation", detail: "Get your GPA back above 2.0 this term.", href: sheetHref(s.save.id, "work", {}, "education") });
  return out;
}

function fmt(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export interface SuggestedAction extends ActivityInstance {
  locationKey: string;
  locationName: string;
  here: boolean;
}

/** A handful of useful next actions: things here first, then reasons to go elsewhere. */
export function suggestions(s: GameState): SuggestedAction[] {
  const here = s.character.locationKey;
  const hereName = LOCATION_BY_KEY[here]?.name ?? here;
  const local = activitiesAt(s, here)
    .filter((a) => !a.blocked)
    .slice(0, 4)
    .map((a) => ({ ...a, locationKey: here, locationName: hereName, here: true }));
  const away: SuggestedAction[] = [];
  const next = agenda(s).find((a) => a.state === "upcoming" || a.state === "now");
  if (next && next.whereKey && next.whereKey !== here && next.action?.type === "activity") {
    const target = next.action;
    const inst = activitiesAt({ ...s, character: { ...s.character, locationKey: next.whereKey } }, next.whereKey).find((a) => a.key === target.key && a.targetId === target.targetId);
    if (inst) away.push({ ...inst, locationKey: next.whereKey, locationName: next.where, here: false });
  }
  if (activeEnrollments(s).length && here !== "penhallow_library" && termAt(s.save.day).termIndex !== null && s.save.hour < 22) {
    const lib = activitiesAt({ ...s, character: { ...s.character, locationKey: "penhallow_library" } }, "penhallow_library").find((a) => a.key === "study" && !a.blocked);
    if (lib && !local.some((l) => l.key === "study")) away.push({ ...lib, locationKey: "penhallow_library", locationName: "Dorsey Library", here: false });
  }
  return [...local, ...away].slice(0, 5);
}

/** One thing you could do right now, wherever it happens: tapping it takes you there first. */
export interface PlanItem {
  id: string;
  label: string;
  /** null when it's right here */
  where: string | null;
  /** where to travel first, if anywhere */
  via: string | null;
  hours: number;
  energy: number;
  costCents: number;
  certainty: string;
  blocked: string | null;
  level: ActivityInstance["level"];
  action: { type: "activity"; key: string; targetId?: string } | { type: "interact"; npcId: string; interaction: "chat" };
}

const NEARBY_HOURS = 0.5;

/**
 * The day, brought to you: the best few things to do anywhere close by, ranked, one per kind,
 * plus someone you know who's nearby. The player never has to go looking.
 */
export function dayPlan(s: GameState): PlanItem[] {
  const here = s.character.locationKey;
  if (s.save.hour >= 23) return [];
  const at = (loc: string): GameState => (loc === here ? s : { ...s, character: { ...s.character, locationKey: loc } });
  const tired = s.character.energy < 35;
  const best = new Map<string, PlanItem & { rank: number }>();
  for (const l of visibleLocations(s)) {
    const away = l.key === here ? 0 : travelHours(here, l.key);
    if (l.locked || away > NEARBY_HOURS || s.save.hour < l.open[0] || s.save.hour >= l.open[1]) continue;
    for (const a of activitiesAt(at(l.key), l.key)) {
      if (a.blocked || a.key === "lecture" || a.key === "club_meeting") continue;
      let rank = a.priority + away * 4;
      // Study the course you're furthest behind in, ideally at the library.
      if (a.key === "study") rank += (s.enrollments.find((e) => e.id === a.targetId)?.assignmentProgress ?? 0) / 100 - (l.key === "penhallow_library" ? 0.5 : 0);
      if (tired && a.energy < 0) rank -= 5;
      if (!tired && a.energy < 0) rank += 3;
      const prev = best.get(a.key);
      if (prev && prev.rank <= rank) continue;
      best.set(a.key, {
        id: `${a.key}-${a.targetId ?? ""}`,
        label: a.label,
        where: l.key === here ? null : l.name,
        via: l.key === here ? null : l.key,
        hours: a.hours + away,
        energy: a.energy,
        costCents: a.costCents + (l.key === here ? 0 : travelCostCents(here, l.key)),
        certainty: a.certainty,
        blocked: null,
        level: a.level,
        action: { type: "activity", key: a.key, targetId: a.targetId },
        rank,
      });
    }
  }
  const items = [...best.values()].sort((a, b) => a.rank - b.rank).slice(0, 4);
  const openNow = new Set(visibleLocations(s).filter((l) => !l.locked && s.save.hour >= l.open[0] && s.save.hour < l.open[1]).map((l) => l.key));
  // Someone you know, close by but not here: catching up is one tap too.
  const friend = s.npcs
    .filter((n) => hasMet(s, n.id))
    .map((n) => ({ n, loc: npcLocation(n, s.save.day, s.save.hour), rel: relationshipFor(s, n.id) }))
    .filter(({ loc }) => loc && loc !== here && travelHours(here, loc) <= NEARBY_HOURS && openNow.has(loc))
    .sort((a, b) => (b.rel?.closeness ?? 0) - (a.rel?.closeness ?? 0))[0];
  if (friend?.loc) {
    const chat = interactionOptions(at(friend.loc), friend.n).find((o) => o.key === "chat" && !o.blocked);
    if (chat)
      items.push({
        id: `chat-${friend.n.id}`,
        label: `Catch up with ${friend.n.firstName}`,
        where: LOCATION_BY_KEY[friend.loc]?.name ?? null,
        via: friend.loc,
        hours: chat.hours + travelHours(here, friend.loc),
        energy: chat.energy,
        costCents: travelCostCents(here, friend.loc),
        certainty: chat.certainty,
        blocked: null,
        level: "activity",
        action: { type: "interact", npcId: friend.n.id, interaction: "chat" },
        rank: 0,
      });
  }
  return items.map(({ rank, ...i }) => (void rank, i));
}

/** "Good morning" etc., by the game's own clock. */
export function greeting(hour: number): string {
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

/** One or two sentences on where your life is right now: the first thing Today says. */
export function situation(s: GameState): string {
  const t = termAt(s.save.day);
  const edu = currentEducation(s);
  const uni = universityOf(s).shortName;
  const friends = s.relationships.filter((r) => r.metDay != null && r.closeness >= 20).length;
  const here = peopleHere(s).filter((p) => p.met);
  const job = primaryCareer(s);
  const parts: string[] = [];
  if (s.save.day === 0) {
    parts.push(`It's your first day at ${uni}. Everyone here is new too.`);
    const twist = FORTUNE_BY_KEY[String(s.character.flags.fortune ?? "")];
    if (twist && twist.key !== "ordinary") parts.push(`Twist: ${twist.title.toLowerCase()}.`);
  }
  else if (edu && edu.termsCompleted === 0 && t.week !== null && t.week < 2) parts.push(`Your first ${t.week === 0 ? "week" : "fortnight"} at ${uni} is underway.`);
  else if (t.phase === "finals") parts.push("It's finals week. Everything you've studied is about to count.");
  else if (job?.kind === "full_time") parts.push(`Another ${weekdayName(s.save.day)} as ${job.title} at ${ORG_BY_KEY[job.orgKey]?.name}.`);
  else if (t.phase === "break") parts.push(`It's ${t.label.toLowerCase()}. No lectures, so the day is yours.`);
  else parts.push(`${t.label} at ${uni}.`);
  if (edu && friends === 0 && s.save.day > 0 && s.save.day < 45) parts.push("You haven't made any real friends yet.");
  else if (here.length === 1) parts.push(`${here[0]!.name} is here.`);
  else if (here.length > 1) parts.push(`${here.length} people you know are here.`);
  if (s.character.energy < 25) parts.push("You're running on empty.");
  else if (s.character.stress >= 70) parts.push("The stress is starting to show.");
  return parts.join(" ");
}

export interface TodayView {
  header: HeaderView;
  objective: Objective;
  decisions: EventView[];
  agenda: AgendaItem[];
  attention: AttentionItem[];
  suggestions: SuggestedAction[];
  people: PresentPerson[];
  plan: PlanItem[];
  /** A job you could apply for right now, brought to you instead of waiting in Career. */
  opening: { key: string; title: string; org: string; pay: string } | null;
  routines: typeof ROUTINES;
  canSkip: boolean;
  skipBlockedReason: string | null;
  recentStory: { id: string; title: string; dateLabel: string }[];
  unread: { npcId: string; name: string; body: string }[];
  goals: GoalProgress[];
  term: TermProgress | null;
}

export interface GoalProgress {
  key: string;
  name: string;
  progress: { value: number; label: string };
}

export interface TermProgress {
  label: string;
  /** 0..1 through the term, finals included */
  value: number;
  next: string;
}

export function activeGoals(s: GameState): GoalProgress[] {
  return s.goals
    .filter((g) => g.status === "active")
    .map((g) => ({ key: g.goalKey, name: GOAL_BY_KEY[g.goalKey]?.name ?? g.goalKey, progress: GOAL_BY_KEY[g.goalKey]?.progress(s) ?? { value: 0, label: "" } }));
}

/** How far through the current term the player is, and how long until finals. */
export function termProgress(s: GameState): TermProgress | null {
  if (!currentEducation(s)) return null;
  const off = s.save.day % YEAR_DAYS;
  const term = off >= FALL_START && off <= FALL_END ? { start: FALL_START, finals: FALL_FINALS, end: FALL_END } : off >= SPRING_START && off <= SPRING_END ? { start: SPRING_START, finals: SPRING_FINALS, end: SPRING_END } : null;
  if (!term) return null;
  const left = term.finals - off;
  return {
    label: termAt(s.save.day).label,
    value: Math.min(1, (off - term.start) / (term.end - term.start)),
    next: left > 1 ? `Finals start in ${left} days` : left === 1 ? "Finals start tomorrow" : "It's finals week",
  };
}

export function todayView(s: GameState): TodayView {
  const decisions = pendingEvents(s).map((e) => eventView(s, e)).filter((x): x is EventView => !!x);
  const blocking = decisions.find((d) => d.importance !== "minor");
  return {
    header: headerView(s),
    objective: objective(s),
    decisions,
    agenda: agenda(s),
    attention: attention(s),
    suggestions: suggestions(s),
    people: peopleHere(s),
    plan: dayPlan(s),
    opening: (() => {
      if (s.careers.some((c) => c.status === "active" || c.status === "pending")) return null;
      const o = careerView(s).opportunities.find((x) => !x.blocked && !x.application && !x.holding);
      return o ? { key: o.key, title: o.title, org: o.org, pay: o.pay } : null;
    })(),
    routines: ROUTINES,
    canSkip: !blocking,
    skipBlockedReason: blocking ? `Decide "${blocking.title}" before skipping ahead.` : null,
    recentStory: [...s.story].sort((a, b) => b.day - a.day).slice(0, 3).map((e) => ({ id: e.id, title: e.title, dateLabel: formatDate(e.day) })),
    unread: s.messages
      .filter((m) => !m.read && !m.fromPlayer)
      .slice(-3)
      .map((m) => ({ npcId: m.npcId, name: s.npcs.find((n) => n.id === m.npcId)?.firstName ?? "", body: m.body })),
    goals: activeGoals(s),
    term: termProgress(s),
  };
}

// ── Explore ──────────────────────────────────────────────────────────────────

export interface LocationSummary {
  key: string;
  name: string;
  kind: string;
  district: string;
  purpose: string;
  description: string;
  hours: string;
  open: boolean;
  locked: string | null;
  here: boolean;
  people: PersonChip[];
  travelLabel: string;
}

export interface ExploreView {
  header: HeaderView;
  city: { name: string; description: string };
  locations: LocationSummary[];
  selected: (LocationSummary & { activities: ActivityInstance[]; present: PresentPerson[]; clubs: { key: string; name: string; when: string; member: boolean; blocked: string | null; duesCents: number; tagline: string }[] }) | null;
}

export function exploreView(s: GameState, selectedKey: string | null): ExploreView {
  const here = s.character.locationKey;
  const locations = visibleLocations(s).map((l): LocationSummary => {
    const people = s.npcs.filter((n) => npcLocation(n, s.save.day, s.save.hour) === l.key).map((n) => personChip(s, n));
    const open = s.save.hour >= l.open[0] && s.save.hour < l.open[1];
    const hrs = travelHours(here, l.key);
    const cost = travelCostCents(here, l.key);
    return {
      key: l.key,
      name: l.name,
      kind: l.kind,
      district: l.district,
      purpose: l.purpose,
      description: l.description,
      hours: l.open[0] === 0 && l.open[1] === 24 ? "Always open" : `${formatHour(l.open[0])}–${l.open[1] === 24 ? "midnight" : formatHour(l.open[1])}`,
      open,
      locked: l.locked,
      here: l.key === here,
      people,
      travelLabel: l.key === here ? "You're here" : `${Math.round(hrs * 60)} min${cost ? `, ${fmt(cost)} bus` : ""}`,
    };
  });
  const sel = locations.find((l) => l.key === (selectedKey ?? here)) ?? null;
  return {
    header: headerView(s),
    city: CITY,
    locations,
    selected: sel
      ? {
          ...sel,
          activities: activitiesAt({ ...s, character: { ...s.character, locationKey: sel.key } }, sel.key),
          present: sel.here ? peopleHere(s) : [],
          clubs: CLUBS.filter((c) => c.locationKey === sel.key).map((c) => ({
            key: c.key,
            name: c.name,
            tagline: c.tagline,
            when: `${weekdayName(c.day)}s, ${formatHour(c.hour)}`,
            member: !!membership(s, c.key),
            blocked: membership(s, c.key) ? null : joinBlocked(s, c),
            duesCents: c.duesCents,
          })),
        }
      : null,
  };
}

// ── Career & education ───────────────────────────────────────────────────────

export function careerView(s: GameState) {
  const edu = currentEducation(s) ?? latestEducation(s);
  const t = termAt(s.save.day);
  const reg = registrationTerm(s);
  const enrollments = s.enrollments
    .filter((e) => e.status !== "dropped" && (t.termIndex === null ? e.termIndex === (edu?.termsCompleted ?? 0) - 1 || e.termIndex === edu?.termsCompleted : e.termIndex === t.termIndex))
    .map((e) => {
      const c = COURSE_BY_KEY[e.courseKey]!;
      const avg = e.assignmentScores.length ? Math.round(e.assignmentScores.reduce((a, b) => a + b, 0) / e.assignmentScores.length) : null;
      return {
        id: e.id,
        code: c.code,
        title: c.title,
        schedule: `${c.days.map((d) => ["Mon", "Tue", "Wed", "Thu", "Fri"][d]).join("/")} ${formatHour(c.hour)}`,
        mastery: Math.round(e.mastery),
        attendance: e.sessionsHeld ? Math.round((e.sessionsAttended / e.sessionsHeld) * 100) : null,
        coursework: Math.round(e.assignmentProgress),
        avgMark: avg,
        letter: e.letter,
        status: e.status,
        termIndex: e.termIndex,
        // For ordering the week as you'd live it: first day, then earliest hour.
        sortKey: (c.days[0] ?? 9) * 24 + c.hour,
      };
    })
    .sort((a, b) => a.sortKey - b.sortKey);
  const transcript = s.enrollments
    .filter((e) => e.letter)
    .map((e) => ({ id: e.id, code: COURSE_BY_KEY[e.courseKey]?.code ?? e.courseKey, title: COURSE_BY_KEY[e.courseKey]?.title ?? "", letter: e.letter!, termIndex: e.termIndex }));
  const grad = currentEducation(s) ? graduationStatus(s) : null;

  const jobs = s.careers
    .filter((c) => c.status === "active" || c.status === "pending")
    .map((c) => {
      const track = TRACK_BY_KEY[c.trackKey]!;
      const outlook = promotionOutlook(s, c);
      return {
        id: c.id,
        title: c.title,
        org: ORG_BY_KEY[c.orgKey]?.name ?? c.orgKey,
        orgDescription: ORG_BY_KEY[c.orgKey]?.description ?? "",
        kind: c.kind,
        status: c.status,
        startLabel: formatDate(c.startDay, { year: true }),
        payLabel: c.kind === "full_time" ? `${fmt(c.payCents)} / year` : c.kind === "internship" ? `${fmt(c.payCents)} / week` : `$${(c.payCents / 100).toFixed(2)} / hour`,
        performance: Math.round(c.performance),
        mechanic: track.mechanic,
        trackName: track.name,
        summary: track.summary,
        metrics: track.metrics.map((m) => ({ key: m.key, label: m.label, value: Math.round(c.metrics[m.key] ?? 0) })),
        focuses: track.focuses.map((f) => ({ key: f.key, label: f.label, description: f.description, hours: f.hours, energy: f.energy })),
        canWorkNow:
          c.status !== "active"
            ? "Starts " + formatDate(c.startDay, { year: true })
            : c.kind === "part_time"
              ? c.metrics.lastWorkDay === s.save.day
                ? "You've already worked a shift today."
                : s.save.hour > 18
                  ? "Too late for a shift."
                  : null
              : !isWorkday(c, s.save.day)
                ? "It's the weekend."
                : workedToday(c, s.save.day)
                  ? "You've put in today's work."
                  : s.save.hour > 10
                    ? "Too late to start a full day. Be in by 10am."
                    : null,
        sprint: track.mechanic === "sprint" ? { commit: c.metrics.sprintCommit ?? 12, delivered: Math.round((c.metrics.sprintDelivered ?? 0) * 10) / 10, daysLeft: Math.max(0, 14 - (s.save.day - (c.metrics.sprintStart ?? s.save.day))) } : null,
        engagement:
          track.mechanic === "engagement" && c.metrics.engagementDue !== undefined
            ? { client: engagementClient(c), daysLeft: Math.max(0, c.metrics.engagementDue - s.save.day), rigor: Math.round(c.metrics.engRigor ?? 0), output: Math.round(c.metrics.engOutput ?? 0), client_: Math.round(c.metrics.engClient ?? 0) }
            : null,
        reviews: c.reviewHistory.slice(-4).reverse().map((r) => ({ ...r, dateLabel: formatDate(r.day, { year: true }) })),
        nextLevel: outlook.next,
        promotionMissing: outlook.missing,
        manager: c.managerNpcId ? s.npcs.find((n) => n.id === c.managerNpcId)?.firstName ?? null : null,
      };
    });

  const opportunities = POSITIONS.map((p) => {
    const v = positionView(s, p);
    const blocked = applicationBlocked(s, p);
    return {
      key: p.key,
      title: p.title,
      org: ORG_BY_KEY[p.orgKey]?.name ?? p.orgKey,
      kind: p.kind,
      track: TRACK_BY_KEY[p.trackKey]?.name ?? "",
      description: p.description,
      pay: p.kind === "full_time" ? `${fmt(p.payCents)} / year` : p.kind === "internship" ? `${fmt(p.payCents)} / week` : `$${(p.payCents / 100).toFixed(2)} / hour`,
      checks: v.checks,
      windowOpen: v.window.open,
      windowReason: v.window.reason,
      blocked,
      application: v.application ? { status: v.application.status, note: v.application.note?.startsWith("interviewed:") ? "Interviewed, waiting to hear back." : v.application.note } : null,
      holding: v.holding,
    };
  });

  // Openings in your direction first, then anything you can apply for; the rest wait behind "More".
  const dir = DIRECTION_BY_KEY[String(s.character.flags.careerDirection ?? "")] ?? null;
  const live = (o: (typeof opportunities)[number]) => o.holding || (!!o.application && ["submitted", "interviewing", "offered"].includes(o.application.status));
  const rank = (o: (typeof opportunities)[number]) => {
    const p = POSITIONS.find((x) => x.key === o.key)!;
    return (live(o) ? 0 : 10) + (dir?.tracks.includes(p.trackKey) ? 0 : 4) + (o.blocked ? 2 : 0) + (p.kind === "part_time" ? 1 : 0);
  };
  const ranked = opportunities.slice().sort((a, b) => rank(a) - rank(b));

  const history = s.careers
    .filter((c) => c.status !== "active" && c.status !== "pending")
    .map((c) => ({ id: c.id, title: c.title, org: ORG_BY_KEY[c.orgKey]?.name ?? "", range: `${formatDate(c.startDay, { year: true })} – ${c.endDay !== null ? formatDate(c.endDay, { year: true }) : ""}`, status: c.status }));

  return {
    header: headerView(s),
    education: edu
      ? {
          institution: universityOf(s).name,
          status: edu.status,
          major: edu.majorKey ? MAJOR_BY_KEY[edu.majorKey]?.name ?? null : null,
          majorKey: edu.majorKey,
          gpa: gpa(edu),
          credits: edu.creditsEarned,
          creditsNeeded: GRADUATION_CREDITS,
          termsCompleted: edu.termsCompleted,
          termLabel: t.label,
          honors: edu.honors,
          enrollments,
          transcript,
          graduation: grad,
          canChangeMajor: edu.status === "enrolled" && (edu.termsCompleted < 6 || !edu.majorKey),
          majors: MAJORS.map((m) => ({ key: m.key, name: m.name, description: m.description, careerHint: m.careerHint })),
          registration:
            reg !== null && edu.status === "enrolled"
              ? {
                  termIndex: reg,
                  current: s.enrollments.filter((e) => e.termIndex === reg && e.status === "active").map((e) => e.courseKey),
                  recommended: recommendedCourses(s),
                  options: courseOptions(s).map((o) => ({
                    key: o.course.key,
                    code: o.course.code,
                    title: o.course.title,
                    level: o.course.level,
                    blurb: o.course.blurb,
                    difficulty: o.course.difficulty,
                    schedule: `${o.course.days.map((d) => ["Mon", "Tue", "Wed", "Thu", "Fri"][d]).join("/")} ${formatHour(o.course.hour)}`,
                    days: o.course.days,
                    hour: o.course.hour,
                    eligible: o.eligible,
                    reason: o.reason,
                    required: o.requiredForMajor,
                    skills: o.course.skills,
                  })),
                }
              : null,
        }
      : null,
    jobs,
    direction: dir ? { key: dir.key, name: dir.name, note: dir.note ?? null } : null,
    directions: DIRECTIONS.map((d) => ({ key: d.key, name: d.name, blurb: d.blurb })),
    opportunities: ranked,
    applications: s.applications
      .slice()
      .reverse()
      .map((a) => {
        const p = POSITIONS.find((x) => x.key === a.positionKey);
        return { id: a.id, title: p?.title ?? a.positionKey, org: ORG_BY_KEY[p?.orgKey ?? ""]?.name ?? "", status: a.status, applied: formatDate(a.appliedDay), note: a.note?.startsWith("interviewed:") ? "Interviewed, waiting to hear back." : a.note };
      }),
    history,
    clubs: { active: activeClubs(s).map((m) => ({ key: m.clubKey, name: CLUB_BY_KEY[m.clubKey]?.name ?? m.clubKey, standing: Math.round(m.standing), officer: isOfficer(s, m.clubKey) })), max: MAX_ACTIVE_CLUBS },
  };
}

// ── Connect ──────────────────────────────────────────────────────────────────

export function connectView(s: GameState, selectedNpcId: string | null) {
  const met = s.npcs.filter((n) => hasMet(s, n.id));
  const people = met
    .map((n) => {
      const chip = personChip(s, n);
      const where = npcLocation(n, s.save.day, s.save.hour);
      return { ...chip, whereNow: where ? LOCATION_BY_KEY[where]?.name ?? null : null, whereKey: where, unread: s.messages.filter((m) => m.npcId === n.id && !m.read && !m.fromPlayer).length };
    })
    .sort((a, b) => b.unread - a.unread || b.closeness - a.closeness);
  const feed = [...s.posts]
    .sort((a, b) => b.day - a.day)
    .map((p) => {
      const author = p.authorNpcId ? s.npcs.find((n) => n.id === p.authorNpcId) : null;
      const reactions = s.reactions.filter((r) => r.postId === p.id);
      const known = author ? hasMet(s, author.id) : true;
      return {
        id: p.id,
        author: author ? { id: author.id, name: `${author.firstName} ${author.lastName}`, occupation: author.occupation, initials: `${author.firstName[0]}${author.lastName[0]}`, known } : { id: null, name: `${s.character.firstName} ${s.character.lastName}`, occupation: statusLine(s), initials: `${s.character.firstName[0]}${s.character.lastName[0]}`, known: true },
        body: p.body,
        dateLabel: formatDate(p.day, { year: true }),
        reactionCount: reactions.length,
        reactors: reactions
          .filter((r) => r.reactorNpcId)
          .slice(0, 3)
          .map((r) => s.npcs.find((n) => n.id === r.reactorNpcId))
          .filter((n): n is Npc => !!n && hasMet(s, n.id))
          .map((n) => n.firstName),
        youReacted: reactions.some((r) => r.reactorNpcId === null),
        isMine: !author,
      };
    });
  const shareable = s.story
    .filter((e) => e.day > 0 && e.significance >= 2 && !s.character.flags[`shared_${e.id}`] && s.save.day - e.day <= 60)
    .sort((a, b) => b.day - a.day)
    .slice(0, 3)
    .map((e) => ({ id: e.id, title: e.title, body: e.body }));

  let selected = null;
  const npc = selectedNpcId ? met.find((n) => n.id === selectedNpcId) : undefined;
  if (npc) {
    const def = NPC_BY_KEY[npc.npcKey]!;
    const rel = relationshipFor(s, npc.id)!;
    selected = {
      ...personChip(s, npc),
      age: ageOn(npc.birthDay, s.save.day),
      pronouns: npc.pronouns,
      trust: Math.round(rel.trust),
      romance: rel.status === "dating" || rel.status === "partner" ? Math.round(rel.romance) : null,
      metLabel: rel.metDay !== null ? formatDate(rel.metDay, { year: true }) : null,
      // Progressive disclosure: you learn more about people as you get closer.
      bio: rel.closeness >= 15 || def.mentor ? def.bio : null,
      ambition: rel.closeness >= 40 ? def.ambition : null,
      interests: rel.closeness >= 25 ? def.interests.map((i) => INTEREST_BY_KEY[i]?.name ?? i) : null,
      memories: s.memories
        .filter((m) => m.npcId === npc.id)
        .sort((a, b) => b.day - a.day)
        .slice(0, 8)
        .map((m) => ({ id: m.id, summary: m.summary, dateLabel: formatDate(m.day, { year: true }), weight: m.weight })),
      milestones: Object.entries(npc.progress)
        .sort((a, b) => b[1] - a[1])
        .map(([k, d]) => ({ key: k, label: def.arc.find((a) => a.key === k)?.story ?? k.replace(/_/g, " "), dateLabel: formatDate(d, { year: true }) })),
      thread: s.messages.filter((m) => m.npcId === npc.id).slice(-30).map((m) => ({ id: m.id, fromPlayer: m.fromPlayer, body: m.body, when: `${formatDate(m.day)}, ${formatHour(m.hour)}` })),
      messageOptions: messageOptions(s, npc),
      whereNow: npcLocation(npc, s.save.day, s.save.hour),
      unreadIds: s.messages.some((m) => m.npcId === npc.id && !m.read),
    };
  }
  return { header: headerView(s), people, feed, shareable, selected };
}

// ── My Life ──────────────────────────────────────────────────────────────────

export function lifeView(
  s: GameState,
  extra: { transactions: { id: string; day: number; amountCents: number; description: string; category: string; accountKind: string }[]; story: { id: string; day: number; age: number; category: string; title: string; body: string; significance: number }[]; snapshots: { day: number; data: Record<string, unknown> }[] },
) {
  const edu = currentEducation(s) ?? latestEducation(s);
  const skills = SKILLS.map((d) => {
    const lvl = skillLevel(s, d.key);
    const xp = skillXp(s, d.key);
    const lo = xpForLevel(lvl);
    const hi = xpForLevel(lvl + 1);
    return { key: d.key, name: d.name, description: d.description, level: lvl, progress: hi > lo ? Math.min(1, (xp - lo) / (hi - lo)) : 0 };
  });
  const byAge = new Map<number, typeof extra.story>();
  for (const e of [...extra.story].sort((a, b) => a.day - b.day)) {
    if (!byAge.has(e.age)) byAge.set(e.age, []);
    byAge.get(e.age)!.push(e);
  }
  const years = Math.floor(s.save.day / YEAR_DAYS);
  const recaps = [];
  for (let y = years - 1; y >= 0; y--) {
    const from = y * YEAR_DAYS;
    const to = from + YEAR_DAYS;
    const start = extra.snapshots.find((x) => x.day === from)?.data as { skills?: Record<string, number>; netWorthCents?: number; friends?: number; gpa?: number | null; title?: string; age?: number } | undefined;
    const end = extra.snapshots.find((x) => x.day === to)?.data as typeof start;
    const entries = extra.story.filter((e) => e.day >= from && e.day < to);
    const skillGains = start?.skills && end?.skills ? Object.entries(end.skills).map(([k, v]) => ({ k, d: v - (start.skills![k] ?? 0) })).filter((x) => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 3) : [];
    recaps.push({
      year: y + 1,
      label: `${calendarYear(from)}–${String(calendarYear(to)).slice(2)}`,
      ageFrom: start?.age ?? null,
      ageTo: end?.age ?? null,
      highlights: entries.filter((e) => e.significance >= 2).map((e) => e.title),
      counts: { education: entries.filter((e) => e.category === "education").length, career: entries.filter((e) => e.category === "career").length, relationships: entries.filter((e) => e.category === "relationships").length },
      netWorthChange: start?.netWorthCents !== undefined && end?.netWorthCents !== undefined ? end.netWorthCents - start.netWorthCents : null,
      friendsFrom: start?.friends ?? null,
      friendsTo: end?.friends ?? null,
      gpa: end?.gpa ?? null,
      titleFrom: start?.title ?? null,
      titleTo: end?.title ?? null,
      skillGains: skillGains.map((g) => ({ name: SKILLS.find((x) => x.key === g.k)?.name ?? g.k, delta: g.d })),
    });
  }
  return {
    header: headerView(s),
    profile: {
      name: `${s.character.firstName} ${s.character.lastName}`,
      pronouns: s.character.pronouns,
      age: playerAge(s),
      background: BACKGROUND_BY_KEY[s.character.background]?.name ?? "",
      backgroundSummary: BACKGROUND_BY_KEY[s.character.background]?.summary ?? "",
      interests: s.interests.map((i) => INTEREST_BY_KEY[i.interestKey]?.name ?? i.interestKey),
      traits: TRAITS.map((t) => ({ key: t.key, name: t.name, low: t.low, high: t.high, value: s.character.traits[t.key] })),
      status: statusLine(s),
      home: LOCATION_BY_KEY[s.character.homeKey]?.name ?? "",
      education: edu ? { name: universityOf(s).name, status: edu.status, major: edu.majorKey ? MAJOR_BY_KEY[edu.majorKey]?.name : null, gpa: gpa(edu), honors: edu.honors } : null,
    },
    skills,
    money: {
      accounts: s.accounts.map((a) => ({ kind: a.kind, name: a.name, balanceCents: a.balanceCents, limitCents: a.limitCents })),
      netWorthCents: netWorth(s),
      transactions: extra.transactions,
    },
    goals: {
      active: s.goals.filter((g) => g.status === "active").map((g) => ({ key: g.goalKey, name: GOAL_BY_KEY[g.goalKey]?.name ?? g.goalKey, description: GOAL_BY_KEY[g.goalKey]?.description ?? "", progress: GOAL_BY_KEY[g.goalKey]?.progress(s) ?? { value: 0, label: "" } })),
      completed: s.goals.filter((g) => g.status === "completed").map((g) => ({ key: g.goalKey, name: GOAL_BY_KEY[g.goalKey]?.name ?? g.goalKey, dateLabel: g.completedDay !== null ? formatDate(g.completedDay, { year: true }) : "" })),
      available: GOALS.filter((g) => !s.goals.some((x) => x.goalKey === g.key && x.status !== "abandoned") && !g.check(s)).map((g) => ({ key: g.key, name: g.name, description: g.description })),
      max: MAX_ACTIVE_GOALS,
    },
    achievements: s.achievements.map((a) => ({ key: a.achievementKey, name: ACHIEVEMENT_BY_KEY[a.achievementKey]?.name ?? a.achievementKey, description: ACHIEVEMENT_BY_KEY[a.achievementKey]?.description ?? "", dateLabel: formatDate(a.day, { year: true }) })),
    timeline: [...byAge.entries()].map(([age, entries]) => ({ age, entries: entries.map((e) => ({ ...e, dateLabel: formatDate(e.day, { year: true }) })) })),
    recaps,
  };
}

// ── Life feed (dashboard) ────────────────────────────────────────────────────

export interface FeedInput {
  day: number;
  hour: number;
  actionType: string;
  summary: string;
  changes: { kind: string; label: string; delta?: number; tone: "positive" | "negative" | "neutral" }[];
}

export interface FeedEntry {
  id: string;
  time: string;
  text: string;
  kind: "action" | "rest" | "milestone";
  changes: { label: string; tone: "positive" | "negative" | "neutral" }[];
}

export interface FeedDay {
  day: number;
  weekday: string;
  dateLabel: string;
  isToday: boolean;
  entries: FeedEntry[];
}

const FEED_CHANGE_KINDS = new Set(["stat", "money", "skill", "relationship", "academic", "career", "item"]);
const REST_ACTIONS = new Set(["end_day", "skip"]);
const FEED_DAYS = 7;

/**
 * Groups recent actions into days, today first, so nothing has to scroll for you to see it.
 * Within a day entries run in order. Milestone story entries close the day they happened.
 * Today is always present, even before you've done anything.
 */
export function feedView(s: GameState, rows: FeedInput[]): FeedDay[] {
  const byDay = new Map<number, FeedEntry[]>();
  const push = (day: number, e: FeedEntry) => byDay.set(day, [...(byDay.get(day) ?? []), e]);
  const since = s.save.day - FEED_DAYS + 1;
  const recent = rows.filter((r) => r.day >= since && r.day <= s.save.day);
  const firstDay = recent.reduce((m, r) => Math.min(m, r.day), s.save.day);

  [...recent].reverse().forEach((r, i) =>
    push(r.day, {
      id: `a${r.day}-${i}`,
      time: formatHour(r.hour),
      text: r.summary,
      kind: REST_ACTIONS.has(r.actionType) ? "rest" : "action",
      changes: r.changes
        .filter((c) => FEED_CHANGE_KINDS.has(c.kind))
        .slice(0, 4)
        .map((c) => ({ label: changeLabel(c), tone: c.tone })),
    }),
  );
  for (const e of s.story) {
    if (e.significance >= 2 && e.day >= firstDay && e.day <= s.save.day) push(e.day, { id: `s${e.id}`, time: "", text: e.title, kind: "milestone", changes: [] });
  }
  if (!byDay.has(s.save.day)) byDay.set(s.save.day, []);

  return [...byDay.keys()]
    .sort((a, b) => b - a)
    .map((day) => ({ day, weekday: weekdayName(day), dateLabel: formatDate(day, { year: false }), isToday: day === s.save.day, entries: byDay.get(day) ?? [] }));
}

/** Matches the result panel: whole numbers from 10 up, one decimal below; a real minus sign. */
function signed(n: number): string {
  const r = Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "0";
}

/** "Energy −12", "Money −$15": money deltas are in cents. */
function changeLabel(c: FeedInput["changes"][number]): string {
  if (c.delta === undefined || c.delta === 0) return c.label;
  if (c.kind === "money") return `${c.label} ${c.delta > 0 ? "+" : "−"}${fmt(Math.abs(c.delta))}`;
  return `${c.label} ${signed(c.delta)}`;
}

// ── End of the free term ─────────────────────────────────────────────────────

export interface TermEndView {
  title: { name: string; line: string };
  gpa: number | null;
  friends: number;
  cashCents: number;
  topSkill: { name: string; level: number } | null;
  moments: { found: number; rare: number; legendary: number };
  highlights: string[];
  cliffhangers: string[];
  shareText: string;
}

/**
 * A title for the life so far, like a trophy at the end of a run. Checked in order, so the
 * rarest kind of term wins.
 */
export function lifeTitle(s: GameState): { name: string; line: string } {
  const m = momentsFound(s);
  const g = gpa(currentEducation(s) ?? s.education[0]);
  const friends = s.relationships.filter((r) => r.metDay != null && r.closeness >= 35).length;
  const money = cash(s);
  const f = s.character.flags;
  if (m.count.legendary >= 2) return { name: "The Chosen One", line: "Two legendary moments in one term. The universe has a favourite." };
  if (money >= 3_000_00) return { name: "The High Roller", line: "Somehow richer than when you arrived. Nobody knows how." };
  if (f.internetFamous || f.scouted) return { name: "The Rising Star", line: "Larkhaven knows your face now." };
  if (m.count.legendary === 1) return { name: "The Lucky One", line: "Something legendary happened to you. Most people never get one." };
  if (g !== null && g >= 3.8 && friends >= 2) return { name: "The Golden Student", line: "Top grades and real friends. Annoyingly well balanced." };
  if (g !== null && g >= 3.7) return { name: "The Scholar", line: "The library staff know your name." };
  if (friends >= 4) return { name: "The Social Butterfly", line: "Everyone on the floor has your number." };
  if (m.found.length >= 8) return { name: "The Wildcard", line: "Strange things keep happening around you." };
  if (money < 0) return { name: "The Survivor", line: "Broke, tired and still standing." };
  if (g !== null && g < 2.3) return { name: "The Free Spirit", line: "Grades are a social construct." };
  return { name: "The Fresh Start", line: "Still finding your feet, and your people." };
}

/** The open threads at the end of the free term: reasons to find out what happens next. */
export function cliffhangers(s: GameState): string[] {
  const out: string[] = [];
  const rel = (key: string) => {
    const n = s.npcs.find((x) => x.npcKey === key);
    return n ? relationshipFor(s, n.id) : undefined;
  };
  const jonah = rel("jonah");
  if (jonah?.metDay != null) out.push("Jonah's app is about to launch, and he wants you in on it.");
  const theo = rel("theo");
  if (theo && theo.closeness >= 15) out.push("Theo has been quiet since finals. Something's wrong, and he hasn't told anyone.");
  const maren = rel("maren");
  if (maren?.metDay != null && out.length < 3) out.push("Maren is taking on more than anyone could carry.");
  const crush = s.relationships.filter((r) => r.romance >= 10).sort((a, b) => b.romance - a.romance)[0];
  if (crush) {
    const n = s.npcs.find((x) => x.id === crush.npcId);
    if (n) out.unshift(`You and ${n.firstName} never quite said it out loud.`);
  }
  if (out.length < 3) out.push("Spring term: internship applications open, and your major has to be decided.");
  if (out.length < 3) out.push("Somewhere out there are legendary moments you haven't found yet.");
  return out.slice(0, 3);
}

export function termEndView(s: GameState): TermEndView {
  const title = lifeTitle(s);
  const g = gpa(currentEducation(s) ?? s.education[0]);
  const friends = s.relationships.filter((r) => r.metDay != null && r.closeness >= 35).length;
  const m = momentsFound(s);
  const top = SKILLS.map((k) => ({ name: k.name, level: skillLevel(s, k.key) })).sort((a, b) => b.level - a.level)[0] ?? null;
  const highlights = [...s.story].filter((e) => e.significance >= 2).sort((a, b) => b.significance - a.significance || b.day - a.day).slice(0, 4).map((e) => e.title);
  const shareText = [
    `${s.character.firstName}'s first term in LifeOS: ${title.name}.`,
    title.line,
    g !== null ? `GPA ${g.toFixed(2)}, ${friends} real friend${friends === 1 ? "" : "s"}, ${m.found.length} moments found${m.count.legendary ? ` (${m.count.legendary} legendary!)` : ""}` : `${friends} real friends · ${m.found.length} moments found`,
    ...highlights.slice(0, 2).map((h) => `• ${h}`),
  ].join("\n");
  return { title, gpa: g, friends, cashCents: cash(s), topSkill: top, moments: { found: m.found.length, rare: m.count.rare, legendary: m.count.legendary }, highlights, cliffhangers: cliffhangers(s), shareText };
}
