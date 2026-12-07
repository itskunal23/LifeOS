import { CLUB_BY_KEY, MAX_ACTIVE_CLUBS, type ClubDef } from "@/content/clubs";
import { spend, canAfford } from "./finance";
import { adjustRelationship, meet } from "./relationships";
import { gainSkill } from "./skills";
import { addStory } from "./story";
import { adjustStat, change, clamp, isStudent, npcByKey, round1, type Tx } from "./state";
import type { ClubMembership, GameState } from "./types";

export function activeClubs(state: GameState): ClubMembership[] {
  return state.clubs.filter((c) => c.status === "active");
}

export function membership(state: GameState, clubKey: string): ClubMembership | undefined {
  return state.clubs.find((c) => c.clubKey === clubKey && c.status === "active");
}

export function joinBlocked(state: GameState, club: ClubDef): string | null {
  if (!isStudent(state)) return "Clubs are for enrolled students.";
  if (membership(state, club.key)) return "You're already a member.";
  if (activeClubs(state).length >= MAX_ACTIVE_CLUBS) return `You can be in at most ${MAX_ACTIVE_CLUBS} clubs at once.`;
  if (!canAfford({ state }, club.duesCents, true)) return "You can't cover the dues right now.";
  return null;
}

export function joinClub(tx: Tx, club: ClubDef) {
  if (club.duesCents > 0) spend(tx, club.duesCents, "clubs", `${club.name} dues`);
  const prior = tx.state.clubs.find((c) => c.clubKey === club.key);
  if (prior) {
    prior.status = "active";
    prior.leftDay = null;
  } else {
    tx.state.clubs.push({
      id: tx.ctx.newId(),
      saveId: tx.state.save.id,
      clubKey: club.key,
      status: "active",
      joinedDay: tx.state.save.day,
      leftDay: null,
      standing: 10,
    });
  }
  const lead = npcByKey(tx.state, club.leadNpcKey);
  if (lead) meet(tx, lead, club.locationKey);
  addStory(tx, { category: "life", title: `Joined ${club.name}`, body: club.tagline, significance: 1 });
  change(tx, { kind: "item", label: `Joined ${club.name}`, tone: "positive" });
}

export function leaveClub(tx: Tx, clubKey: string) {
  const m = membership(tx.state, clubKey);
  if (!m) return;
  m.status = "left";
  m.leftDay = tx.state.save.day;
  const club = CLUB_BY_KEY[clubKey];
  change(tx, { kind: "item", label: `Left ${club?.name ?? clubKey}`, tone: "neutral" });
}

/** Attend a club's regular meeting. */
export function attendMeeting(tx: Tx, club: ClubDef): string {
  const m = membership(tx.state, club.key)!;
  m.standing = round1(clamp(m.standing + 6, 0, 100));
  for (const s of club.skills) gainSkill(tx, s, 6);
  adjustStat(tx, "wellbeing", 3);
  adjustStat(tx, "stress", -3);
  m.standing = round1(m.standing);
  // Meet and bond with members who are there.
  let bonded = "";
  for (const key of club.memberNpcKeys) {
    const npc = npcByKey(tx.state, key);
    if (!npc) continue;
    meet(tx, npc, club.locationKey);
    adjustRelationship(tx, npc, { closeness: 3, trust: 1 }, `Showed up to ${club.name}`);
    bonded ||= npc.firstName;
  }
  tx.state.character.flags[`club_${club.key}_last`] = tx.state.save.day;
  return bonded ? `${club.name}: a good session. ${bonded} saved you a seat.` : `${club.name}: a good session.`;
}

export function isOfficer(state: GameState, clubKey: string): boolean {
  return state.character.flags[`officer_${clubKey}`] === true;
}
