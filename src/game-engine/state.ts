import type {
  Account,
  AccountKind,
  CareerRecord,
  Change,
  EducationRecord,
  EngineContext,
  Enrollment,
  GameState,
  Npc,
  Relationship,
  SkillKey,
  StatKey,
} from "./types";
import { ageOn } from "./time";
import { LETTERS } from "@/content/academics";

/** Mutable run context threaded through engine functions while resolving an action. */
export interface Tx {
  state: GameState;
  ctx: EngineContext;
  changes: Change[];
  notes: string[];
  /** set during autopilot to avoid flooding feedback with per-day lines */
  quiet: boolean;
}

export function makeTx(state: GameState, ctx: EngineContext): Tx {
  return { state, ctx, changes: [], notes: [], quiet: false };
}

export function note(tx: Tx, line: string) {
  if (!tx.quiet) tx.notes.push(line);
}

export function change(tx: Tx, c: Change) {
  if (tx.quiet) return;
  const existing = tx.changes.find((x) => x.kind === c.kind && x.label === c.label && x.delta !== undefined && c.delta !== undefined);
  if (existing && existing.delta !== undefined && c.delta !== undefined) {
    existing.delta += c.delta;
    existing.tone = existing.delta > 0 ? "positive" : existing.delta < 0 ? "negative" : "neutral";
    return;
  }
  tx.changes.push(c);
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const round1 = (v: number) => Math.round(v * 10) / 10;

export function deepClone<T>(v: T): T {
  return structuredClone(v);
}

// ── Character ────────────────────────────────────────────────────────────────

export function playerAge(state: GameState): number {
  return ageOn(state.character.birthDay, state.save.day);
}

export function playerName(state: GameState): string {
  return state.character.firstName;
}

const STAT_LABEL: Record<StatKey, string> = { energy: "Energy", wellbeing: "Wellbeing", stress: "Stress" };

export function adjustStat(tx: Tx, key: StatKey, delta: number) {
  const c = tx.state.character;
  const before = c[key];
  c[key] = clamp(round1(before + delta), 0, 100);
  const actual = round1(c[key] - before);
  if (actual !== 0 && key !== "energy") {
    const good = key === "stress" ? actual < 0 : actual > 0;
    change(tx, { kind: "stat", label: STAT_LABEL[key], delta: actual, tone: good ? "positive" : "negative" });
  }
}

export function setFlag(state: GameState, key: string, value: number | string | boolean) {
  state.character.flags[key] = value;
}

export function flag(state: GameState, key: string): number | string | boolean | undefined {
  return state.character.flags[key];
}

// ── Skills ───────────────────────────────────────────────────────────────────

/** Experience scale: roughly 3,000 xp takes a skill from 0 to 63. */
export const XP_SCALE = 3000;

/** Skill level 0..100 with diminishing returns on experience. */
export function exactLevel(xp: number): number {
  return 100 * (1 - Math.exp(-Math.max(0, xp) / XP_SCALE));
}

export function levelFromXp(xp: number): number {
  return Math.floor(exactLevel(xp));
}

export function xpForLevel(level: number): number {
  if (level <= 0) return 0;
  return -XP_SCALE * Math.log(1 - Math.min(level, 99.9) / 100);
}

export function skillXp(state: GameState, key: SkillKey): number {
  return state.skills.find((s) => s.skillKey === key)?.xp ?? 0;
}

export function skillLevel(state: GameState, key: SkillKey): number {
  return levelFromXp(skillXp(state, key));
}

// ── Money ────────────────────────────────────────────────────────────────────

export function account(state: GameState, kind: AccountKind): Account | undefined {
  return state.accounts.find((a) => a.kind === kind);
}

export function cash(state: GameState): number {
  return account(state, "checking")?.balanceCents ?? 0;
}

export function availableCredit(state: GameState): number {
  const credit = account(state, "credit");
  if (!credit || credit.limitCents === null) return 0;
  return credit.limitCents + credit.balanceCents; // balance is negative when owing
}

export function netWorth(state: GameState): number {
  return state.accounts.reduce((sum, a) => sum + a.balanceCents, 0);
}

export function formatMoney(cents: number, opts: { sign?: boolean } = {}): string {
  const abs = Math.abs(cents) / 100;
  const s = abs.toLocaleString("en-US", { minimumFractionDigits: abs % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
  const sign = cents < 0 ? "−" : opts.sign ? "+" : "";
  return `${sign}$${s}`;
}

// ── Education ────────────────────────────────────────────────────────────────

export function currentEducation(state: GameState): EducationRecord | undefined {
  return state.education.find((e) => e.status === "enrolled");
}

export function latestEducation(state: GameState): EducationRecord | undefined {
  return [...state.education].sort((a, b) => b.startDay - a.startDay)[0];
}

export function hasDegree(state: GameState): boolean {
  return state.education.some((e) => e.status === "graduated");
}

export function isStudent(state: GameState): boolean {
  return currentEducation(state) !== undefined;
}

export function gpa(edu: EducationRecord | undefined): number | null {
  if (!edu || edu.creditsAttempted === 0) return null;
  return Math.round((edu.gradePoints / edu.creditsAttempted) * 100) / 100;
}

export function letterFor(score: number): { letter: string; points: number } {
  for (const l of LETTERS) if (score >= l.min) return { letter: l.letter, points: l.points };
  return { letter: "F", points: 0 };
}

export function activeEnrollments(state: GameState): Enrollment[] {
  return state.enrollments.filter((e) => e.status === "active");
}

export function passedCourses(state: GameState): Set<string> {
  return new Set(state.enrollments.filter((e) => e.status === "passed").map((e) => e.courseKey));
}

// ── Careers ──────────────────────────────────────────────────────────────────

export function activeCareers(state: GameState): CareerRecord[] {
  return state.careers.filter((c) => c.status === "active");
}

export function primaryCareer(state: GameState): CareerRecord | undefined {
  const active = activeCareers(state);
  return active.find((c) => c.kind === "full_time") ?? active.find((c) => c.kind === "internship") ?? active[0];
}

// ── NPCs & relationships ─────────────────────────────────────────────────────

export function npcByKey(state: GameState, key: string): Npc | undefined {
  return state.npcs.find((n) => n.npcKey === key);
}

export function npcById(state: GameState, id: string): Npc | undefined {
  return state.npcs.find((n) => n.id === id);
}

export function relationshipFor(state: GameState, npcId: string): Relationship | undefined {
  return state.relationships.find((r) => r.npcId === npcId);
}

export function hasMet(state: GameState, npcId: string): boolean {
  return relationshipFor(state, npcId)?.metDay != null;
}

export function npcName(npc: Npc): string {
  return npc.firstName;
}

export function npcFullName(npc: Npc): string {
  return `${npc.firstName} ${npc.lastName}`;
}
