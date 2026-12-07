import { universityOf } from "@/content/universities";
import {
  COURSE_BY_KEY,
  COURSES,
  GRADUATION_CREDITS,
  GRADUATION_MIN_GPA,
  LECTURE_HOURS,
  MAJOR_BY_KEY,
  MAX_COURSES,
  MIN_COURSES,
  type CourseDef,
} from "@/content/academics";
import { BACKGROUND_BY_KEY, HOUSING_PER_TERM_CENTS, TUITION_PER_TERM_CENTS } from "@/content/skills";
import { post } from "./finance";
import { roll } from "./rng";
import { gainSkill } from "./skills";
import { addStory, award } from "./story";
import {
  activeEnrollments,
  adjustStat,
  change,
  clamp,
  currentEducation,
  gpa,
  letterFor,
  note,
  passedCourses,
  round1,
  type Tx,
} from "./state";
import { termAt, termName, termStartDay, weekday } from "./time";
import type { EducationRecord, Enrollment, GameState } from "./types";

export function studentYear(edu: EducationRecord): number {
  return Math.floor(edu.termsCompleted / 2) + 1;
}

export function courseMeetsOn(course: CourseDef, day: number): boolean {
  const t = termAt(day);
  return t.phase === "classes" && course.days.includes(weekday(day));
}

export function lecturesToday(state: GameState): { enrollment: Enrollment; course: CourseDef }[] {
  return activeEnrollments(state)
    .map((e) => ({ enrollment: e, course: COURSE_BY_KEY[e.courseKey]! }))
    .filter(({ course }) => course && courseMeetsOn(course, state.save.day))
    .sort((a, b) => a.course.hour - b.course.hour);
}

/** The term players are registering for right now (current term, or the next one during breaks). */
export function registrationTerm(state: GameState): number | null {
  const edu = currentEducation(state);
  if (!edu) return null;
  const t = termAt(state.save.day);
  if (t.termIndex !== null) {
    // Add/drop is open during the first week of term.
    return t.week === 0 ? t.termIndex : null;
  }
  // During breaks: register for the upcoming term within 3 weeks of its start.
  const next = edu.termsCompleted;
  const start = termStartDay(next);
  return start - state.save.day <= 21 && start > state.save.day ? next : null;
}

export function enrollmentsForTerm(state: GameState, termIndex: number): Enrollment[] {
  return state.enrollments.filter((e) => e.termIndex === termIndex && e.status !== "dropped");
}

export interface CourseOption {
  course: CourseDef;
  eligible: boolean;
  reason: string | null;
  requiredForMajor: boolean;
}

export function courseOptions(state: GameState): CourseOption[] {
  const edu = currentEducation(state);
  if (!edu) return [];
  const passed = passedCourses(state);
  const year = studentYear(edu);
  const major = edu.majorKey ? MAJOR_BY_KEY[edu.majorKey] : undefined;
  return COURSES.filter((c) => !passed.has(c.key)).map((course) => {
    let reason: string | null = null;
    if (course.level > year + 1) reason = `Year ${course.level - 1}+ course`;
    const missing = course.prereqs.filter((p) => !passed.has(p));
    if (!reason && missing.length) reason = `Needs ${missing.map((m) => COURSE_BY_KEY[m]?.code ?? m).join(", ")}`;
    return { course, eligible: reason === null, reason, requiredForMajor: !!major?.required.includes(course.key) };
  });
}

export function conflicts(a: CourseDef, b: CourseDef): boolean {
  if (!a.days.some((d) => b.days.includes(d))) return false;
  return Math.abs(a.hour - b.hour) < LECTURE_HOURS;
}

export function validateRegistration(state: GameState, courseKeys: string[]): string[] {
  const errors: string[] = [];
  const term = registrationTerm(state);
  if (term === null) return ["Course registration isn't open right now."];
  const unique = [...new Set(courseKeys)];
  if (unique.length < MIN_COURSES) errors.push(`Choose at least ${MIN_COURSES} courses.`);
  if (unique.length > MAX_COURSES) errors.push(`You can take at most ${MAX_COURSES} courses.`);
  const options = new Map(courseOptions(state).map((o) => [o.course.key, o]));
  const chosen: CourseDef[] = [];
  for (const key of unique) {
    const opt = options.get(key);
    if (!opt) errors.push(`${COURSE_BY_KEY[key]?.code ?? key} isn't available to you.`);
    else if (!opt.eligible) errors.push(`${opt.course.code}: ${opt.reason}.`);
    else chosen.push(opt.course);
  }
  for (let i = 0; i < chosen.length; i++)
    for (let j = i + 1; j < chosen.length; j++)
      if (conflicts(chosen[i]!, chosen[j]!)) errors.push(`${chosen[i]!.code} and ${chosen[j]!.code} meet at the same time.`);
  return errors;
}

export function register(tx: Tx, courseKeys: string[]) {
  const edu = currentEducation(tx.state)!;
  const term = registrationTerm(tx.state)!;
  // Replace any existing registration for that term (add/drop).
  for (const e of enrollmentsForTerm(tx.state, term)) {
    if (!courseKeys.includes(e.courseKey)) e.status = "dropped";
  }
  const existing = new Set(enrollmentsForTerm(tx.state, term).map((e) => e.courseKey));
  for (const key of new Set(courseKeys)) {
    if (existing.has(key)) continue;
    tx.state.enrollments.push(newEnrollment(tx, edu.id, key, term));
  }
  change(tx, { kind: "academic", label: `Registered for ${courseKeys.length} courses`, tone: "neutral" });
}

export function newEnrollment(tx: { state: GameState; ctx: Tx["ctx"] }, educationId: string, courseKey: string, termIndex: number): Enrollment {
  return {
    id: tx.ctx.newId(),
    saveId: tx.state.save.id,
    educationId,
    courseKey,
    termIndex,
    mastery: 0,
    sessionsHeld: 0,
    sessionsAttended: 0,
    lastAttendedDay: null,
    assignmentProgress: 0,
    assignmentScores: [],
    examScore: null,
    finalScore: null,
    letter: null,
    status: "active",
  };
}

/** Default course load: major requirements first, then the easiest eligible courses. */
export function recommendedCourses(state: GameState, count = 4): string[] {
  const options = courseOptions(state).filter((o) => o.eligible);
  options.sort((a, b) => Number(b.requiredForMajor) - Number(a.requiredForMajor) || a.course.level - b.course.level || a.course.difficulty - b.course.difficulty);
  const chosen: CourseDef[] = [];
  for (const o of options) {
    if (chosen.length >= count) break;
    if (chosen.some((c) => conflicts(c, o.course))) continue;
    chosen.push(o.course);
  }
  return chosen.map((c) => c.key);
}

function focusFactor(state: GameState): number {
  const c = state.character;
  let f = 1;
  if (c.energy < 30) f -= 0.25;
  if (c.stress > 70) f -= 0.15;
  if (c.wellbeing > 65) f += 0.05;
  return Math.max(0.5, f);
}

export function attendLecture(tx: Tx, enrollment: Enrollment) {
  const course = COURSE_BY_KEY[enrollment.courseKey]!;
  const f = focusFactor(tx.state);
  const gain = (1.5 / course.difficulty) * f;
  enrollment.mastery = round1(clamp(enrollment.mastery + gain, 0, 100));
  enrollment.sessionsAttended += 1;
  enrollment.lastAttendedDay = tx.state.save.day;
  for (const s of course.skills) gainSkill(tx, s, 5 / course.skills.length + 1);
  change(tx, { kind: "academic", label: `${course.code} understanding`, delta: round1(gain), tone: "positive" });
}

export function study(tx: Tx, enrollment: Enrollment, efficiency: number) {
  const course = COURSE_BY_KEY[enrollment.courseKey]!;
  const f = focusFactor(tx.state) * efficiency;
  const mastery = (1.6 / course.difficulty) * f;
  const progress = 32 * f;
  enrollment.mastery = round1(clamp(enrollment.mastery + mastery, 0, 100));
  enrollment.assignmentProgress = round1(clamp(enrollment.assignmentProgress + progress, 0, 100));
  for (const s of course.skills) gainSkill(tx, s, (6 / course.skills.length + 1) * efficiency);
  adjustStat(tx, "stress", 1.2);
  change(tx, { kind: "academic", label: `${course.code} understanding`, delta: round1(mastery), tone: "positive" });
  change(tx, { kind: "academic", label: `${course.code} coursework`, delta: round1(progress), tone: "positive" });
}

/** Called at the end of every day. */
export function endOfDayAcademics(tx: Tx) {
  const { state } = tx;
  const t = termAt(state.save.day);
  if (t.phase !== "classes") return;
  for (const e of activeEnrollments(state)) {
    const course = COURSE_BY_KEY[e.courseKey];
    if (course && course.days.includes(weekday(state.save.day))) {
      e.sessionsHeld += 1;
      if (e.lastAttendedDay !== state.save.day) {
        // A missed lecture is a small, recoverable setback.
        e.mastery = round1(Math.max(0, e.mastery - 0.4));
      }
    }
  }
  // Coursework is due every second Friday.
  if (weekday(state.save.day) === 4 && t.week !== null && t.week % 2 === 1) {
    for (const e of activeEnrollments(state)) {
      const course = COURSE_BY_KEY[e.courseKey]!;
      let score: number;
      if (e.assignmentProgress >= 100) {
        score = clamp(52 + e.mastery * 0.45 + roll(state) * 8, 0, 100);
      } else {
        score = e.assignmentProgress * 0.55 + e.mastery * 0.25;
      }
      score = Math.round(score);
      e.assignmentScores.push(score);
      const done = e.assignmentProgress >= 100;
      e.assignmentProgress = 0;
      if (!tx.quiet) {
        note(tx, done ? `${course.code} coursework submitted, marked ${score}/100.` : `${course.code} coursework was due and you weren't finished. It went in incomplete: ${score}/100.`);
      }
      change(tx, { kind: "academic", label: `${course.code} coursework mark`, delta: score, tone: score >= 70 ? "positive" : "negative" });
    }
  }
}

export interface TermResult {
  termIndex: number;
  courses: { code: string; title: string; letter: string; score: number }[];
  termGpa: number;
  cumulativeGpa: number | null;
}

/** Runs once the term's finals week is over. */
export function gradeTerm(tx: Tx, termIndex: number): TermResult | null {
  const { state } = tx;
  const edu = currentEducation(state);
  if (!edu) return null;
  const enrollments = state.enrollments.filter((e) => e.termIndex === termIndex && e.status === "active");
  if (enrollments.length === 0) return null;
  let points = 0;
  let credits = 0;
  const courses: TermResult["courses"] = [];
  for (const e of enrollments) {
    const course = COURSE_BY_KEY[e.courseKey]!;
    const stressPenalty = state.character.stress > 70 ? (state.character.stress - 70) * 0.25 : 0;
    const exam = clamp(e.mastery * 0.8 + 16 - (course.difficulty - 1) * 20 + (roll(state) - 0.5) * 14 - stressPenalty, 0, 100);
    const attendance = e.sessionsHeld > 0 ? e.sessionsAttended / e.sessionsHeld : 1;
    const assignments = e.assignmentScores.length ? e.assignmentScores.reduce((a, b) => a + b, 0) / e.assignmentScores.length : 0;
    const final = Math.round(0.15 * attendance * 100 + 0.35 * assignments + 0.5 * exam);
    const { letter, points: p } = letterFor(final);
    e.examScore = Math.round(exam);
    e.finalScore = final;
    e.letter = letter;
    e.status = letter === "F" ? "failed" : "passed";
    points += p * course.credits;
    credits += course.credits;
    if (e.status === "passed") edu.creditsEarned += course.credits;
    courses.push({ code: course.code, title: course.title, letter, score: final });
  }
  edu.gradePoints = round1(edu.gradePoints + points);
  edu.creditsAttempted += credits;
  edu.termsCompleted += 1;
  const termGpa = Math.round((points / credits) * 100) / 100;
  const cumulative = gpa(edu);
  const summary = courses.map((c) => `${c.code} ${c.letter}`).join(", ");
  addStory(tx, {
    category: "education",
    title: `Finished ${termName(termIndex)}, GPA ${termGpa.toFixed(2)}`,
    body: summary,
    significance: termIndex === 0 ? 2 : 1,
  });
  tx.changes.push({ kind: "academic", label: `Term GPA ${termGpa.toFixed(2)}`, tone: termGpa >= 3 ? "positive" : termGpa >= 2 ? "neutral" : "negative" });
  if (termGpa >= 3.7) {
    award(tx, "deans_list");
  }
  if (cumulative !== null && cumulative < 2.0) {
    state.character.flags.probation = true;
    addStory(tx, { category: "education", title: "Placed on academic probation", body: "Your cumulative GPA fell below 2.0. Lift it next term to clear probation.", significance: 2 });
  } else if (state.character.flags.probation) {
    state.character.flags.probation = false;
    addStory(tx, { category: "education", title: "Cleared academic probation", body: "Your GPA is back above 2.0.", significance: 1 });
  }
  return { termIndex, courses, termGpa, cumulativeGpa: cumulative };
}

export function graduationStatus(state: GameState): { eligible: boolean; missing: string[] } {
  const edu = currentEducation(state);
  if (!edu) return { eligible: false, missing: ["Not enrolled"] };
  const missing: string[] = [];
  if (edu.creditsEarned < GRADUATION_CREDITS) missing.push(`${GRADUATION_CREDITS - edu.creditsEarned} more credits`);
  const g = gpa(edu) ?? 0;
  if (g < GRADUATION_MIN_GPA) missing.push(`GPA of ${GRADUATION_MIN_GPA.toFixed(1)} (currently ${g.toFixed(2)})`);
  if (!edu.majorKey) missing.push("A declared major");
  else {
    const passed = passedCourses(state);
    const req = MAJOR_BY_KEY[edu.majorKey]!.required.filter((k) => !passed.has(k));
    if (req.length) missing.push(`Major requirements: ${req.map((k) => COURSE_BY_KEY[k]?.code ?? k).join(", ")}`);
  }
  return { eligible: missing.length === 0, missing };
}

export function graduate(tx: Tx) {
  const edu = currentEducation(tx.state)!;
  const g = gpa(edu) ?? 0;
  edu.status = "graduated";
  edu.endDay = tx.state.save.day;
  edu.honors = g >= 3.8 ? "With highest distinction" : g >= 3.5 ? "With distinction" : null;
  const major = edu.majorKey ? MAJOR_BY_KEY[edu.majorKey]?.name : "General Studies";
  addStory(tx, {
    category: "education",
    title: `Graduated from ${universityOf(tx.state).name}`,
    body: `B.Sc. in ${major}, GPA ${g.toFixed(2)}${edu.honors ? `, ${edu.honors.toLowerCase()}` : ""}.`,
    significance: 3,
  });
  award(tx, "graduated");
}

/** Charges tuition and housing to the student loan at the start of each term. */
export function chargeTermFees(tx: Tx, termIndex: number) {
  const bg = BACKGROUND_BY_KEY[tx.state.character.background];
  const scholarship = bg?.scholarshipPerTermCents ?? 0;
  const tuition = Math.round(TUITION_PER_TERM_CENTS * universityOf(tx.state).tuitionFactor);
  const net = tuition + HOUSING_PER_TERM_CENTS - scholarship;
  post(tx, "student_loan", -net, "tuition", `${termName(termIndex)} tuition & housing${scholarship ? " (after scholarship)" : ""}`);
}

export function declareMajor(tx: Tx, majorKey: string) {
  const edu = currentEducation(tx.state)!;
  const major = MAJOR_BY_KEY[majorKey]!;
  const previous = edu.majorKey;
  edu.majorKey = majorKey;
  addStory(tx, {
    category: "education",
    title: previous ? `Switched major to ${major.name}` : `Declared a major in ${major.name}`,
    body: major.description,
    significance: 2,
  });
}
