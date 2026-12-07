import { NPC_BY_KEY, NPCS, type NpcDef } from "@/content/npcs";
import { chance, roll } from "./rng";
import { addStory } from "./story";
import { npcByKey, relationshipFor, type Tx } from "./state";
import { remember } from "./relationships";
import { isWeekend, termAt, timeBlock, YEAR_DAYS } from "./time";
import type { EngineContext, GameState, Npc, Reaction } from "./types";

export function createNpcs(saveId: string, ctx: EngineContext): Npc[] {
  return NPCS.map((def) => ({
    id: ctx.newId(),
    saveId,
    npcKey: def.key,
    firstName: def.firstName,
    lastName: def.lastName,
    pronouns: def.pronouns,
    birthDay: -def.ageAtStart * YEAR_DAYS - ((def.key.charCodeAt(0) * 37) % 300),
    traits: { ...def.traits },
    occupation: def.occupation,
    orgKey: def.orgKey,
    majorKey: def.majorKey,
    status: "active",
    progress: {},
    flags: { phase: def.initialPhase },
  }));
}

export function npcDef(npc: Npc): NpcDef | undefined {
  return NPC_BY_KEY[npc.npcKey];
}

export function npcPhase(npc: Npc): "student" | "working" | "away" {
  const p = npc.flags.phase;
  return p === "working" || p === "away" ? p : "student";
}

export function reached(npc: Npc | undefined, milestone: string): boolean {
  return !!npc && npc.progress[milestone] !== undefined;
}

const ORG_LOCATION: Record<string, string> = {
  lumen: "lumen_office",
  harrow_vale: "harrow_vale_office",
  kestrel: "old_town",
  fernbank: "foundry_nine",
};

/** Where an NPC is at a given moment. null = not reachable in person. */
export function npcLocation(npc: Npc, day: number, hour: number): string | null {
  if (npc.status !== "active") return null;
  const def = npcDef(npc);
  if (!def) return null;
  const phase = npcPhase(npc);
  if (phase === "away") return null;
  const block = timeBlock(hour);
  const weekend = isWeekend(day);
  if (phase === "student") {
    const t = termAt(day);
    if (t.season === "winter_break") return null;
    if (t.season === "summer") {
      // Students with a summer job are at work on weekdays; everyone else is away.
      const workLoc = npc.orgKey ? ORG_LOCATION[npc.orgKey] : undefined;
      if (workLoc && !weekend && block !== "evening") return workLoc;
      return weekend && block === "evening" ? "the_lantern" : null;
    }
  }
  const schedule = def.schedules[phase] ?? def.schedules.working ?? def.schedules.student;
  if (!schedule) return null;
  return (weekend ? schedule.weekend : schedule.weekday)[block];
}

export function peopleAt(state: GameState, locationKey: string): Npc[] {
  return state.npcs.filter((n) => npcLocation(n, state.save.day, state.save.hour) === locationKey);
}

function addPost(tx: Tx, npc: Npc | null, kind: string, body: string) {
  const post = {
    id: tx.ctx.newId(),
    saveId: tx.state.save.id,
    authorNpcId: npc?.id ?? null,
    day: tx.state.save.day,
    kind,
    body,
  };
  tx.state.posts.push(post);
  // Other NPCs who plausibly know the author react — classmates, clubmates, colleagues.
  const reactions: Reaction[] = [];
  for (const other of tx.state.npcs) {
    if (npc && other.id === npc.id) continue;
    const knows = npc
      ? other.majorKey === npc.majorKey || other.orgKey === npc.orgKey || (other.flags.phase === "student" && npc.flags.phase === "student")
      : (relationshipFor(tx.state, other.id)?.closeness ?? 0) >= 20;
    if (!knows) continue;
    const warmth = other.traits.agreeableness / 100;
    if (!chance(tx.state, 0.25 + warmth * 0.35)) continue;
    reactions.push({
      id: tx.ctx.newId(),
      saveId: tx.state.save.id,
      postId: post.id,
      reactorNpcId: other.id,
      kind: other.traits.openness > 75 ? "insightful" : other.traits.agreeableness > 70 ? "support" : "applaud",
      day: tx.state.save.day,
    });
  }
  tx.state.reactions.push(...reactions);
  return post;
}

export function playerPost(tx: Tx, kind: string, body: string) {
  return addPost(tx, null, kind, body);
}

export function sendNpcMessage(tx: Tx, npc: Npc, body: string) {
  tx.state.messages.push({
    id: tx.ctx.newId(),
    saveId: tx.state.save.id,
    npcId: npc.id,
    fromPlayer: false,
    day: tx.state.save.day,
    hour: tx.state.save.hour,
    body,
    read: false,
  });
}

/**
 * Weekly world tick: each NPC may hit the next milestone in their arc. NPC lives move
 * forward whether or not the player is involved — but the player's relationship and
 * past help can tilt the odds.
 */
export function simulateNpcWeek(tx: Tx) {
  const { state } = tx;
  for (const npc of state.npcs) {
    const def = npcDef(npc);
    if (!def || npc.status !== "active") continue;
    const rel = relationshipFor(state, npc.id);
    for (const m of def.arc) {
      if (reached(npc, m.key)) continue;
      if (state.save.day < m.earliestDay) continue;
      if (m.requires && !m.requires.every((r) => reached(npc, r))) continue;
      if (m.excludes && m.excludes.some((r) => reached(npc, r))) continue;
      let p = m.weeklyChance;
      if (m.closeBoost && rel && rel.closeness >= 40) p += m.closeBoost;
      if (m.flagBoost && rel?.flags[m.flagBoost.flag]) p += m.flagBoost.amount;
      if (roll(state) >= p) continue;

      npc.progress[m.key] = state.save.day;
      if (m.set?.occupation) npc.occupation = m.set.occupation;
      if (m.set && "orgKey" in m.set) npc.orgKey = m.set.orgKey ?? null;
      if (m.set?.phase) npc.flags.phase = m.set.phase;
      if (m.post) addPost(tx, npc, "milestone", m.post);
      const met = rel?.metDay != null;
      if (met && m.message && (rel?.closeness ?? 0) >= 25) sendNpcMessage(tx, npc, m.message);
      if (met && m.story && (rel?.closeness ?? 0) >= 45) {
        addStory(tx, { category: "relationships", title: m.story, body: `${npc.firstName}'s life moved on, and you were part of it.`, significance: 1, npcId: npc.id });
      }
      if (met) remember(tx, npc, "life_event", m.story ?? `${npc.firstName}: ${m.key.replace(/_/g, " ")}`, 2);
      break; // at most one milestone per NPC per week
    }
  }
}

export { npcByKey };
