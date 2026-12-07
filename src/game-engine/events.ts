import { EVENT_BY_KEY, EVENTS } from "@/content/events";
import type { ChoicePreview, EventDef, EventRarity } from "./event-types";
import { roll } from "./rng";
import { note, type Tx } from "./state";
import type { GameEvent, GameState } from "./types";

function lastFired(state: GameState, key: string): number | null {
  let last: number | null = null;
  for (const e of state.events) if (e.eventKey === key && (last === null || e.day > last)) last = e.day;
  return last;
}

function canFire(state: GameState, def: EventDef): boolean {
  if (state.events.some((e) => e.eventKey === def.key && e.status === "pending")) return false;
  const last = lastFired(state, def.key);
  if (last !== null) {
    if (def.once) return false;
    if (def.cooldownDays !== undefined && state.save.day - last < def.cooldownDays) return false;
  }
  return def.when ? def.when(state) : true;
}

function fire(tx: Tx, def: EventDef): GameEvent | null {
  const context = def.build ? def.build(tx) : {};
  if (context === null) return null;
  const expires = def.expiresIn === undefined ? 3 : def.expiresIn;
  const ev: GameEvent = {
    id: tx.ctx.newId(),
    saveId: tx.state.save.id,
    eventKey: def.key,
    day: tx.state.save.day,
    status: "pending",
    context,
    choiceKey: null,
    resolvedDay: null,
    expiresDay: expires === null ? null : tx.state.save.day + expires,
    outcome: null,
  };
  tx.state.events.push(ev);
  return ev;
}

/** Morning check: conditional events, then at most one random event. */
export function triggerEvents(tx: Tx): GameEvent[] {
  const fired: GameEvent[] = [];
  for (const def of EVENTS) {
    if (def.trigger !== "condition") continue;
    if (canFire(tx.state, def)) {
      const ev = fire(tx, def);
      if (ev) fired.push(ev);
    }
  }
  const recentRandom = tx.state.events.some((e) => EVENT_BY_KEY[e.eventKey]?.trigger === "random" && tx.state.save.day - e.day < 2);
  // The first month is busier, so a new player meets the story within their first sessions.
  if (!recentRandom && roll(tx.state) < (tx.state.save.day < 30 ? 0.35 : 0.24)) {
    const pool = EVENTS.filter((d) => d.trigger === "random" && canFire(tx.state, d));
    const total = pool.reduce((s, d) => s + (d.weight ?? 1), 0);
    if (total > 0) {
      let r = roll(tx.state) * total;
      for (const d of pool) {
        r -= d.weight ?? 1;
        if (r <= 0) {
          const ev = fire(tx, d);
          if (ev) fired.push(ev);
          break;
        }
      }
    }
  }
  return fired;
}

/** Events past their expiry resolve with their default choice (or simply lapse). */
export function expireEvents(tx: Tx) {
  for (const ev of tx.state.events) {
    if (ev.status !== "pending" || ev.expiresDay === null || ev.expiresDay > tx.state.save.day) continue;
    const def = EVENT_BY_KEY[ev.eventKey];
    const choice = def?.choices.find((c) => c.key === def.defaultChoice);
    ev.status = "expired";
    ev.resolvedDay = tx.state.save.day;
    if (def && choice && !choice.unavailable?.(tx.state, ev)) {
      // Default choices are deliberately low-cost; apply quietly but keep the outcome.
      const hourBefore = tx.state.save.hour;
      ev.choiceKey = choice.key;
      ev.outcome = choice.resolve(tx, ev);
      tx.state.save.hour = hourBefore;
      note(tx, `${def.title(tx.state, ev)}: you didn't decide in time. ${ev.outcome}`);
    }
  }
}

export function pendingEvents(state: GameState): GameEvent[] {
  return state.events.filter((e) => e.status === "pending").sort((a, b) => importanceRank(b) - importanceRank(a) || a.day - b.day);
}

function importanceRank(ev: GameEvent): number {
  const imp = EVENT_BY_KEY[ev.eventKey]?.importance;
  return imp === "life" ? 3 : imp === "major" ? 2 : 1;
}

export function blocksAutopilot(ev: GameEvent): boolean {
  const imp = EVENT_BY_KEY[ev.eventKey]?.importance;
  return imp === "major" || imp === "life";
}

export interface EventView {
  id: string;
  key: string;
  title: string;
  body: string;
  category: string;
  importance: string;
  rarity: EventRarity | null;
  contentNote: string | null;
  npcKey: string | null;
  day: number;
  expiresDay: number | null;
  choices: { key: string; label: string; unavailable: string | null; preview: ChoicePreview }[];
}

export function eventView(state: GameState, ev: GameEvent): EventView | null {
  const def = EVENT_BY_KEY[ev.eventKey];
  if (!def) return null;
  return {
    id: ev.id,
    key: def.key,
    title: def.title(state, ev),
    body: def.body(state, ev),
    category: def.category,
    importance: def.importance,
    rarity: def.trigger === "random" ? (def.rarity ?? "common") : null,
    contentNote: def.contentNote ?? null,
    npcKey: def.npcKey?.(state, ev) ?? null,
    day: ev.day,
    expiresDay: ev.expiresDay,
    choices: def.choices.map((c) => ({
      key: c.key,
      label: c.label,
      unavailable: c.unavailable?.(state, ev) ?? null,
      preview: c.preview(state, ev),
    })),
  };
}

export interface MomentsFound {
  found: { key: string; title: string; rarity: EventRarity; day: number }[];
  total: Record<EventRarity, number>;
  count: Record<EventRarity, number>;
}

// Direction scenarios only happen on one path, so they'd make the set impossible to finish.
const collectible = (d: EventDef | undefined) => d?.trigger === "random" && !d.key.startsWith("dir_");

/** The collection: every distinct random moment this life has stumbled into, by rarity. */
export function momentsFound(state: GameState): MomentsFound {
  const total: Record<EventRarity, number> = { common: 0, rare: 0, legendary: 0 };
  for (const d of EVENTS) if (collectible(d)) total[d.rarity ?? "common"] += 1;
  const seen = new Map<string, GameEvent>();
  for (const e of state.events) {
    const def = EVENT_BY_KEY[e.eventKey];
    if (collectible(def) && !seen.has(e.eventKey)) seen.set(e.eventKey, e);
  }
  const found = [...seen.values()].map((e) => {
    const def = EVENT_BY_KEY[e.eventKey]!;
    return { key: def.key, title: def.title(state, e), rarity: def.rarity ?? "common", day: e.day };
  });
  const count: Record<EventRarity, number> = { common: 0, rare: 0, legendary: 0 };
  for (const f of found) count[f.rarity] += 1;
  return { found, total, count };
}
