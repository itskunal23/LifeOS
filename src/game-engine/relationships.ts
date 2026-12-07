import { NPC_BY_KEY } from "@/content/npcs";
import { LOCATION_BY_KEY } from "@/content/world";
import { addStory } from "./story";
import { change, clamp, playerName, relationshipFor, round1, type Tx } from "./state";
import type { GameState, Npc, Relationship, RelationshipStatus, TraitKey } from "./types";

export const STATUS_LABEL: Record<RelationshipStatus, string> = {
  acquaintance: "Acquaintance",
  friend: "Friend",
  close_friend: "Close friend",
  strained: "Strained",
  dating: "Dating",
  partner: "Partner",
};

export function ensureRelationship(tx: Tx, npc: Npc): Relationship {
  let rel = relationshipFor(tx.state, npc.id);
  if (!rel) {
    rel = {
      id: tx.ctx.newId(),
      saveId: tx.state.save.id,
      npcId: npc.id,
      metDay: null,
      closeness: 0,
      trust: 20,
      romance: 0,
      status: "acquaintance",
      roles: [],
      lastInteractionDay: null,
      flags: {},
    };
    tx.state.relationships.push(rel);
  }
  return rel;
}

export function remember(tx: Tx, npc: Npc, kind: string, summary: string, weight: number) {
  tx.state.memories.push({
    id: tx.ctx.newId(),
    saveId: tx.state.save.id,
    npcId: npc.id,
    day: tx.state.save.day,
    kind,
    summary,
    weight,
  });
}

export function meet(tx: Tx, npc: Npc, where: string) {
  const rel = ensureRelationship(tx, npc);
  if (rel.metDay !== null) return rel;
  rel.metDay = tx.state.save.day;
  rel.lastInteractionDay = tx.state.save.day;
  rel.closeness = Math.max(rel.closeness, 5);
  const place = LOCATION_BY_KEY[where]?.name ?? where;
  remember(tx, npc, "first_meeting", `Met ${playerName(tx.state)} at ${place}.`, 3);
  change(tx, { kind: "relationship", label: `Met ${npc.firstName} ${npc.lastName}`, tone: "positive" });
  const def = NPC_BY_KEY[npc.npcKey];
  if (def && !def.mentor) {
    addStory(tx, { category: "relationships", title: `Met ${npc.firstName}`, body: `Met ${npc.firstName} ${npc.lastName} at ${place}.`, significance: 1, npcId: npc.id });
  }
  return rel;
}

export function statusFor(rel: Relationship): RelationshipStatus {
  if (rel.status === "dating" || rel.status === "partner") {
    if (rel.closeness < 0 || rel.romance < 15) return rel.closeness >= 35 ? "friend" : "strained";
    return rel.status;
  }
  if (rel.closeness <= -20) return "strained";
  if (rel.closeness >= 70 && rel.trust >= 60) return "close_friend";
  if (rel.closeness >= 35) return "friend";
  return "acquaintance";
}

export interface RelDelta {
  closeness?: number;
  trust?: number;
  romance?: number;
}

export function adjustRelationship(tx: Tx, npc: Npc, delta: RelDelta, reason: string) {
  const rel = ensureRelationship(tx, npc);
  const before = { c: rel.closeness, t: rel.trust, r: rel.romance, s: rel.status };
  // Gains slow down as a relationship deepens; losses don't.
  const c = delta.closeness ?? 0;
  const scaledC = c > 0 ? c * (1 - Math.max(0, rel.closeness) / 160) : c;
  rel.closeness = round1(clamp(rel.closeness + scaledC, -100, 100));
  rel.trust = round1(clamp(rel.trust + (delta.trust ?? 0), 0, 100));
  rel.romance = round1(clamp(rel.romance + (delta.romance ?? 0), 0, 100));
  rel.lastInteractionDay = tx.state.save.day;
  rel.status = statusFor(rel);

  const dc = round1(rel.closeness - before.c);
  const dt = round1(rel.trust - before.t);
  const dr = round1(rel.romance - before.r);
  if (dc !== 0 || dt !== 0 || dr !== 0) {
    tx.state.relationshipChanges.push({
      id: tx.ctx.newId(),
      saveId: tx.state.save.id,
      npcId: npc.id,
      day: tx.state.save.day,
      closenessDelta: dc,
      trustDelta: dt,
      romanceDelta: dr,
      reason,
    });
  }
  if (dc !== 0) change(tx, { kind: "relationship", label: npc.firstName, delta: dc, tone: dc > 0 ? "positive" : "negative" });
  if (rel.status !== before.s) {
    const label = STATUS_LABEL[rel.status];
    change(tx, { kind: "relationship", label: `${npc.firstName}, now ${label.toLowerCase()}`, tone: rel.status === "strained" ? "negative" : "positive" });
    if (rel.status === "friend" && before.s === "acquaintance") {
      addStory(tx, { category: "relationships", title: `Became friends with ${npc.firstName}`, body: reason, significance: 1, npcId: npc.id });
      remember(tx, npc, "milestone", `Became friends with ${playerName(tx.state)}.`, 3);
    }
    if (rel.status === "close_friend") {
      addStory(tx, { category: "relationships", title: `${npc.firstName} became a close friend`, body: `Somewhere along the way, ${npc.firstName} became one of your people.`, significance: 2, npcId: npc.id });
      remember(tx, npc, "milestone", `Considers ${playerName(tx.state)} one of their closest friends.`, 4);
    }
    if (rel.status === "strained") {
      remember(tx, npc, "conflict", `Things went sour with ${playerName(tx.state)}: ${reason}`, 4);
    }
  }
  return rel;
}

const TRAITS: TraitKey[] = ["openness", "conscientiousness", "extraversion", "agreeableness", "resilience"];

/** -1..1: how naturally this NPC gets along with the player. Deterministic. */
export function compatibility(state: GameState, npc: Npc): number {
  const p = state.character.traits;
  const diff = TRAITS.reduce((sum, k) => sum + Math.abs(p[k] - npc.traits[k]), 0) / (TRAITS.length * 100);
  const similarity = 1 - diff * 1.6; // ~ -0.6..1
  const npcInterests = NPC_BY_KEY[npc.npcKey]?.interests ?? [];
  const shared = state.interests.filter((i) => npcInterests.includes(i.interestKey)).length;
  const warmth = (npc.traits.agreeableness - 50) / 200;
  return clamp(similarity * 0.6 + shared * 0.15 + warmth, -1, 1);
}

export function sharedInterests(state: GameState, npc: Npc): string[] {
  const npcInterests = NPC_BY_KEY[npc.npcKey]?.interests ?? [];
  return state.interests.map((i) => i.interestKey).filter((k) => npcInterests.includes(k));
}

/** Weekly drift: relationships you don't tend slowly fade. Roommates fade slower. */
export function decayRelationships(tx: Tx) {
  const day = tx.state.save.day;
  for (const rel of tx.state.relationships) {
    if (rel.metDay === null || rel.lastInteractionDay === null) continue;
    const idle = day - rel.lastInteractionDay;
    if (idle < 21 || rel.closeness <= 15) continue;
    const living = rel.roles.includes("roommate") && rel.flags.livingTogether !== false;
    const loss = living ? 0.5 : idle > 90 ? 2 : 1;
    rel.closeness = round1(Math.max(15, rel.closeness - loss));
    if (rel.status === "dating" || rel.status === "partner") rel.romance = round1(Math.max(0, rel.romance - loss));
    rel.status = statusFor(rel);
  }
}
