// Calendar and academic-year model.
// Day 0 is Monday, 1 September 2031 — the first day of the player's first term.
// An academic year is exactly 52 weeks (364 days) so weekdays stay aligned.

export const START_DATE_UTC = Date.UTC(2031, 8, 1);
export const YEAR_DAYS = 364;
export const DAY_START_HOUR = 7;
export const DAY_END_HOUR = 24;

// Fall: Sep 1 – Dec 14 · Winter break · Spring: Jan 5 – Apr 19 · Summer (internships May 11 – Aug 2)
export const FALL_START = 0;
export const FALL_FINALS = 98;
export const FALL_END = 104;
export const SPRING_START = 126;
export const SPRING_FINALS = 224;
export const SPRING_END = 230;
export const SUMMER_START = 231;
export const INTERNSHIP_START = 252;
export const INTERNSHIP_WEEKS = 12;
export const CLASS_WEEKS = 14;

const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export function dateOf(day: number): Date {
  return new Date(START_DATE_UTC + day * 86_400_000);
}

/** 0 = Monday … 6 = Sunday */
export function weekday(day: number): number {
  return ((day % 7) + 7) % 7;
}

export function weekdayName(day: number): string {
  return WEEKDAY_NAMES[weekday(day)] ?? "Monday";
}

export function isWeekend(day: number): boolean {
  return weekday(day) >= 5;
}

export function formatDate(day: number, opts: { weekday?: boolean; year?: boolean } = {}): string {
  const d = dateOf(day);
  const parts: string[] = [];
  if (opts.weekday) parts.push(`${weekdayName(day).slice(0, 3)},`);
  parts.push(`${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`);
  if (opts.year) parts.push(String(d.getUTCFullYear()));
  return parts.join(" ");
}

export function calendarYear(day: number): number {
  return dateOf(day).getUTCFullYear();
}

export function monthIndex(day: number): number {
  const d = dateOf(day);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}

export function formatHour(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60);
  const suffix = h < 12 ? "am" : "pm";
  const display = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${display}${suffix}` : `${display}:${String(m).padStart(2, "0")}${suffix}`;
}

export type TimeBlock = "morning" | "afternoon" | "evening";

export function timeBlock(hour: number): TimeBlock {
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

export function academicYear(day: number): number {
  return Math.floor(day / YEAR_DAYS);
}

export function yearOffset(day: number): number {
  return ((day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS;
}

export type Season = "fall" | "winter_break" | "spring" | "summer";

export interface TermInfo {
  season: Season;
  /** 0-based index of the academic term (fall of year 1 = 0, spring of year 1 = 1, …) */
  termIndex: number | null;
  /** Week within the term (0-based), null outside terms */
  week: number | null;
  phase: "classes" | "finals" | "break";
  label: string;
}

export function termAt(day: number): TermInfo {
  const year = academicYear(day);
  const off = yearOffset(day);
  if (off <= FALL_END) {
    const week = Math.floor((off - FALL_START) / 7);
    return {
      season: "fall",
      termIndex: year * 2,
      week,
      phase: off >= FALL_FINALS ? "finals" : "classes",
      label: `Fall term, week ${week + 1}`,
    };
  }
  if (off < SPRING_START) {
    return { season: "winter_break", termIndex: null, week: null, phase: "break", label: "Winter break" };
  }
  if (off <= SPRING_END) {
    const week = Math.floor((off - SPRING_START) / 7);
    return {
      season: "spring",
      termIndex: year * 2 + 1,
      week,
      phase: off >= SPRING_FINALS ? "finals" : "classes",
      label: `Spring term, week ${week + 1}`,
    };
  }
  return { season: "summer", termIndex: null, week: null, phase: "break", label: "Summer" };
}

export function termStartDay(termIndex: number): number {
  const year = Math.floor(termIndex / 2);
  return year * YEAR_DAYS + (termIndex % 2 === 0 ? FALL_START : SPRING_START);
}

export function termEndDay(termIndex: number): number {
  const year = Math.floor(termIndex / 2);
  return year * YEAR_DAYS + (termIndex % 2 === 0 ? FALL_END : SPRING_END);
}

export function termName(termIndex: number): string {
  const year = Math.floor(termIndex / 2);
  return `${termIndex % 2 === 0 ? "Fall" : "Spring"} ${calendarYear(termStartDay(termIndex)) + (termIndex % 2 === 0 ? 0 : 0)}, year ${year + 1}`;
}

/** Days within a term on which coursework is due (every second Friday of the class weeks). */
export function isAssignmentDueDay(day: number): boolean {
  const t = termAt(day);
  if (t.phase !== "classes" || t.week === null) return false;
  return weekday(day) === 4 && t.week % 2 === 1;
}

export function nextAssignmentDueDay(day: number): number | null {
  for (let d = day; d < day + 15; d++) {
    if (isAssignmentDueDay(d)) return d;
  }
  return null;
}

export function ageOn(birthDay: number, day: number): number {
  return Math.floor((day - birthDay) / YEAR_DAYS);
}

export function daysUntilBirthday(birthDay: number, day: number): number {
  const since = (((day - birthDay) % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS;
  return since === 0 ? 0 : YEAR_DAYS - since;
}
