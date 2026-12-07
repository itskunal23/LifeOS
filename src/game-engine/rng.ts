import type { GameState } from "./types";

// Deterministic RNG: every draw is derived from the save seed plus a counter stored in
// the save. Retrying the same action from the same state yields the same outcome, so
// outcomes can't be re-rolled by refreshing.

function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a: number): number {
  let t = (a + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function seededFloat(seed: string, counter: number): number {
  return mulberry32(hashString(`${seed}:${counter}`));
}

/** Draw a float in [0, 1) and advance the save's RNG counter. */
export function roll(state: GameState): number {
  const value = seededFloat(state.save.seed, state.save.rngCounter);
  state.save.rngCounter += 1;
  return value;
}

export function rollInt(state: GameState, min: number, max: number): number {
  return min + Math.floor(roll(state) * (max - min + 1));
}

export function pick<T>(state: GameState, items: readonly T[]): T {
  if (items.length === 0) throw new Error("pick() on empty list");
  return items[Math.floor(roll(state) * items.length)] as T;
}

export function chance(state: GameState, probability: number): boolean {
  return roll(state) < probability;
}

/** Stable pick that does not consume RNG — used for flavour text. */
export function stablePick<T>(items: readonly T[], key: string): T {
  if (items.length === 0) throw new Error("stablePick() on empty list");
  return items[hashString(key) % items.length] as T;
}
